import "server-only";
import { db } from "@/lib/db";
import { admin } from "@/modules/auth/authorization";
import { DomainError } from "@/lib/errors";
import { publicImage } from "@/modules/storage/s3";
import { mutationInput, reservesPlacement } from "./schema";
const include = {
  sponsor: { include: { logoAsset: true } },
  creatives: { include: { asset: true } },
  tours: {
    include: { tour: { select: { id: true, name: true, city: true } } },
  },
} as const;
export async function adminSponsorships() {
  await admin();
  const [sponsors, campaigns] = await Promise.all([
    db().sponsor.findMany({
      include: { logoAsset: true },
      orderBy: { name: "asc" },
    }),
    db().sponsorshipCampaign.findMany({
      include,
      orderBy: { updatedAt: "desc" },
      take: 100,
    }),
  ]);
  return {
    sponsors: sponsors.map((s) => ({
      ...s,
      logoUrl: publicImage(s.logoAsset.objectKey),
    })),
    campaigns: campaigns.map((c) => ({
      ...c,
      startsAt: c.startsAt.toISOString(),
      endsAt: c.endsAt.toISOString(),
      creatives: c.creatives.map((a) => ({
        ...a,
        url: publicImage(a.asset.objectKey),
      })),
      tourIds: c.tours.map((t) => t.tourId),
    })),
  };
}
export async function liveSponsorships(now = new Date()) {
  return db().sponsorshipCampaign.findMany({
    where: {
      status: { in: ["ACTIVE", "SCHEDULED"] },
      startsAt: { lte: now },
      endsAt: { gt: now },
      sponsor: { isActive: true },
    },
    include,
    orderBy: { id: "asc" },
  });
}
export async function saveSponsorship(input: unknown) {
  const actor = await admin();
  const value = mutationInput.parse(input);
  return db().$transaction(
    async (tx) => {
      // Serialize all campaign/sponsor edits, including overlap checks, across requests.
      await tx.$queryRaw`SELECT 1 FROM pg_advisory_xact_lock(78231011)`;
      let id: string;
      let action: string;
      if (value.kind === "sponsor") {
        const {
          id: givenId,
          name,
          logoAssetId,
          altText,
          websiteUrl,
          isActive,
        } = value;
        const data = { name, logoAssetId, altText, websiteUrl, isActive };
        const asset = await tx.sponsorshipAsset.findUnique({
          where: { id: data.logoAssetId },
        });
        if (!asset || asset.purpose !== "LOGO")
          throw new DomainError("Elige un logo subido desde este formulario.");
        if (
          givenId &&
          !(await tx.sponsor.findUnique({ where: { id: givenId } }))
        )
          throw new DomainError("La marca no existe.", 404);
        const row = givenId
          ? await tx.sponsor.update({ where: { id: givenId }, data })
          : await tx.sponsor.create({ data });
        id = row.id;
        action = givenId ? "SPONSOR_UPDATED" : "SPONSOR_CREATED";
      } else if (value.kind === "state") {
        if (
          !(await tx.sponsorshipCampaign.findUnique({
            where: { id: value.id },
          }))
        )
          throw new DomainError("La campaña no existe.", 404);
        await tx.sponsorshipCampaign.update({
          where: { id: value.id },
          data: { status: value.status },
        });
        id = value.id;
        action =
          value.status === "PAUSED"
            ? "SPONSORSHIP_PAUSED"
            : "SPONSORSHIP_ENDED";
      } else {
        const {
          id: givenId,
          creatives,
          tourIds,
          internalName,
          sponsorId,
          status,
          startsAt,
          endsAt,
          clickUrl,
          notes,
        } = value;
        const data = {
          internalName,
          sponsorId,
          status,
          startsAt,
          endsAt,
          clickUrl,
          notes,
        };
        if (
          givenId &&
          !(await tx.sponsorshipCampaign.findUnique({ where: { id: givenId } }))
        )
          throw new DomainError("La campaña no existe.", 404);
        const sponsor = await tx.sponsor.findUnique({
          where: { id: data.sponsorId },
        });
        if (!sponsor) throw new DomainError("Elige una marca existente.");
        if (reservesPlacement(data.status) && !sponsor.isActive)
          throw new DomainError(
            "Activa la marca antes de programar la campaña.",
          );
        const dates = {
          startsAt: new Date(data.startsAt),
          endsAt: new Date(data.endsAt),
        };
        if (reservesPlacement(data.status) && dates.endsAt <= new Date())
          throw new DomainError("La campaña debe terminar en el futuro.");
        if (reservesPlacement(data.status) && creatives.length) {
          const conflict = await tx.sponsorshipCampaign.findFirst({
            where: {
              ...(givenId ? { id: { not: givenId } } : {}),
              status: { in: ["ACTIVE", "SCHEDULED"] },
              startsAt: { lt: dates.endsAt },
              endsAt: { gt: dates.startsAt },
              creatives: {
                some: { placement: { in: creatives.map((c) => c.placement) } },
              },
            },
          });
          if (conflict)
            throw new DomainError(
              "Ya existe una campaña reservada para alguna de estas ubicaciones durante esa vigencia.",
              409,
            );
        }
        const assets = await tx.sponsorshipAsset.findMany({
          where: { id: { in: creatives.map((c) => c.assetId) } },
        });
        if (
          creatives.some(
            (c) =>
              !assets.some(
                (a) =>
                  a.id === c.assetId &&
                  (a.purpose === c.placement ||
                    (c.placement === "HOME_SPONSOR_STRIP" &&
                      a.purpose === "LOGO")),
              ),
          )
        )
          throw new DomainError("Sube un creativo válido para cada ubicación.");
        const count = await tx.tour.count({
          where: {
            id: { in: tourIds },
            status: "PUBLISHED",
            provider: { user: { suspendedAt: null } },
          },
        });
        if (count !== tourIds.length)
          throw new DomainError(
            "Algún plan ya no está publicado o disponible.",
            409,
          );
        const payload = { ...data, ...dates };
        const row = givenId
          ? await tx.sponsorshipCampaign.update({
              where: { id: givenId },
              data: payload,
            })
          : await tx.sponsorshipCampaign.create({ data: payload });
        id = row.id;
        await tx.sponsorshipCreative.deleteMany({ where: { campaignId: id } });
        await tx.campaignTour.deleteMany({ where: { campaignId: id } });
        if (creatives.length)
          await tx.sponsorshipCreative.createMany({
            data: creatives.map((c) => ({ ...c, campaignId: id })),
          });
        if (tourIds.length)
          await tx.campaignTour.createMany({
            data: tourIds.map((tourId) => ({ campaignId: id, tourId })),
          });
        action = givenId ? "SPONSORSHIP_UPDATED" : "SPONSORSHIP_CREATED";
      }
      await tx.adminAction.create({
        data: {
          actorId: actor.id,
          action,
          targetId: id,
          note:
            value.kind === "campaign"
              ? value.internalName
              : value.kind === "sponsor"
                ? value.name
                : value.status,
        },
      });
      return { id };
    },
    { timeout: 15000 },
  );
}
