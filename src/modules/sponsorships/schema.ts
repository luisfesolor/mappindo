import { z } from "zod";
export const placements = [
  "HOME_SPONSOR_STRIP",
  "HOME_RAIL_LEFT",
  "HOME_RAIL_RIGHT",
  "HOME_MOBILE_BANNER",
] as const;
export const statuses = [
  "DRAFT",
  "SCHEDULED",
  "ACTIVE",
  "PAUSED",
  "ENDED",
] as const;
export const placementLabels: Record<(typeof placements)[number], string> = {
  HOME_SPONSOR_STRIP: "Franja sobre destacados",
  HOME_RAIL_LEFT: "Lateral izquierdo · 320 × 1200 px",
  HOME_RAIL_RIGHT: "Lateral derecho · 320 × 1200 px",
  HOME_MOBILE_BANNER: "Banner móvil · 640 × 200 px",
};
export const statusLabels = {
  DRAFT: "Borrador",
  SCHEDULED: "Programada",
  ACTIVE: "Activa",
  PAUSED: "Pausada",
  ENDED: "Finalizada",
};
const text = (max: number) => z.string().trim().min(1).max(max);
export const httpsUrl = z
  .string()
  .trim()
  .max(2000)
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        !!url.hostname &&
        !url.username &&
        !url.password
      );
    } catch {
      return false;
    }
  }, "Usa una dirección HTTPS válida, sin credenciales.");
export const sponsorInput = z
  .object({
    kind: z.literal("sponsor"),
    id: text(128).optional(),
    name: text(100),
    logoAssetId: text(128),
    altText: text(180),
    websiteUrl: httpsUrl,
    isActive: z.boolean(),
  })
  .strict();
export const campaignInput = z
  .object({
    kind: z.literal("campaign"),
    id: text(128).optional(),
    internalName: text(120),
    sponsorId: text(128),
    status: z.enum(statuses),
    startsAt: z.iso.datetime(),
    endsAt: z.iso.datetime(),
    clickUrl: httpsUrl,
    notes: z.string().trim().max(1000),
    creatives: z
      .array(
        z
          .object({
            placement: z.enum(placements),
            assetId: text(128),
            altText: text(180),
            targetUrl: httpsUrl.optional(),
          })
          .strict(),
      )
      .max(4),
    tourIds: z.array(text(128)).max(100),
  })
  .strict()
  .superRefine((v, ctx) => {
    if (new Date(v.endsAt) <= new Date(v.startsAt))
      ctx.addIssue({
        code: "custom",
        message: "El fin debe ser posterior al inicio.",
        path: ["endsAt"],
      });
    if (
      new Set(v.creatives.map((c) => c.placement)).size !== v.creatives.length
    )
      ctx.addIssue({
        code: "custom",
        message: "No repitas ubicaciones.",
        path: ["creatives"],
      });
    if (new Set(v.tourIds).size !== v.tourIds.length)
      ctx.addIssue({
        code: "custom",
        message: "No repitas planes.",
        path: ["tourIds"],
      });
    if (!v.creatives.length && !v.tourIds.length)
      ctx.addIssue({
        code: "custom",
        message: "Añade una ubicación o un plan.",
        path: ["creatives"],
      });
  });
export const mutationInput = z.union([
  sponsorInput,
  campaignInput,
  z
    .object({
      kind: z.literal("state"),
      id: text(128),
      status: z.enum(["PAUSED", "ENDED"]),
    })
    .strict(),
]);
export const reservesPlacement = (status: string) =>
  status === "ACTIVE" || status === "SCHEDULED";
export function isCampaignLive(
  c: {
    status: string;
    startsAt: Date;
    endsAt: Date;
    sponsor: { isActive: boolean };
  },
  now = new Date(),
) {
  return (
    c.sponsor.isActive &&
    reservesPlacement(c.status) &&
    c.startsAt <= now &&
    c.endsAt > now
  );
}
export function periodsOverlap(
  a: { startsAt: Date; endsAt: Date },
  b: { startsAt: Date; endsAt: Date },
) {
  return a.startsAt < b.endsAt && b.startsAt < a.endsAt;
}
export function validCreativeSize(
  purpose: string,
  width: number,
  height: number,
) {
  if (purpose === "HOME_RAIL_LEFT" || purpose === "HOME_RAIL_RIGHT")
    return (
      width >= 160 &&
      height >= 600 &&
      Math.abs(width / height - 160 / 600) < 0.035
    );
  if (purpose === "HOME_MOBILE_BANNER")
    return (
      width >= 320 && height >= 100 && Math.abs(width / height - 3.2) < 0.35
    );
  return (
    width >= 80 && height >= 24 && width / height <= 8 && height / width <= 3
  );
}
