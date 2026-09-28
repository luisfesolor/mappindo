import {
  assertNoPlanHistory,
  removePlanRows,
  rethrowPlanDeletion,
} from "./deletion";
import { limitActor } from "@/lib/rate-limit";
import "server-only";
import { db } from "@/lib/db";
import { providerActor } from "@/modules/auth/authorization";
import { DomainError } from "@/lib/errors";
import { tourInput, tourDraftInput, slugify } from "./schema";
import { assertPublishable } from "./policy";
import type { Prisma } from "@/generated/prisma/client";
import { requiredLegal } from "@/modules/legal/service";
import { assertTourCatalogChoice, lockedOperationalSettings, requireEnabled } from "@/modules/platform/operations";
export class ProviderTermsRequired extends DomainError {
  constructor(public versionId: string) { super("Acepta los términos vigentes para guías y anfitriones antes de publicar.", 409); }
}
async function attachCover(
  tx: Prisma.TransactionClient,
  tourId: string,
  uploadId: string | undefined,
  providerId: string,
) {
  if (!uploadId) return;
  const asset = await tx.uploadIntent.findFirst({
    where: {
      id: uploadId,
      providerId,
      kind: "PHOTO",
      completedAt: { not: null },
    },
  });
  if (!asset?.objectKey || (asset.tourId && asset.tourId !== tourId))
    throw new DomainError("La portada no pertenece a este plan.", 403);
  await tx.uploadIntent.update({ where: { id: uploadId }, data: { tourId } });
  await tx.tourImage.upsert({
    where: { tourId_position: { tourId, position: 0 } },
    create: {
      tourId,
      position: 0,
      objectKey: asset.objectKey,
      alt: asset.description,
    },
    update: { objectKey: asset.objectKey, alt: asset.description },
  });
  await tx.tour.update({ where: { id: tourId }, data: { coverPhotoUrl: "" } });
}
export async function saveTour(input: unknown, id?: string) {
  const user = await providerActor();
  await limitActor(user.id, "tour-write", 20);
  const providerId = user.provider.id;
  const { stops, coverUploadId, removeCover, ...data } =
    tourDraftInput.parse(input);
  const stopRows = stops.map((s, position) => ({ ...s, position }));
  return db().$transaction(
    async (tx) => {
      if (id) {
        const existing = await tx.tour.findFirst({ where: { id, providerId } });
        if (!existing) throw new DomainError("Plan no encontrado.", 404);
        await assertTourCatalogChoice(tx, data, existing);
        await tx.tourStop.deleteMany({ where: { tourId: id } });
        const result = await tx.tour.update({
          where: { id },
          data: {
            ...data,
            citySlug: slugify(data.city),
            status: "DRAFT",
            version: { increment: 1 },
            stops: { create: stopRows },
          },
        });
        if (removeCover) {
          await tx.tourImage.deleteMany({ where: { tourId: id, position: 0 } });
          await tx.tour.update({ where: { id }, data: { coverPhotoUrl: "" } });
        }
        await attachCover(tx, id, coverUploadId, providerId);
        return result;
      }
      await assertTourCatalogChoice(tx, data);
      const result = await tx.tour.create({
        data: {
          ...data,
          providerId,
          citySlug: slugify(data.city),
          slug: `${slugify(data.name)}-${crypto.randomUUID().slice(0, 8)}`,
          stops: { create: stopRows },
        },
      });
      await attachCover(tx, result.id, coverUploadId, providerId);
      return result;
    },
    { isolationLevel: "Serializable" },
  );
}
export async function changeStatus(id: string, status: "PUBLISHED" | "PAUSED", legal?: { versionId: string; accepted: boolean }) {
  const user = await providerActor();
  await limitActor(user.id, "tour-write", 20);
  return db().$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "Tour" WHERE id = ${id} FOR UPDATE`;
      const tour = await tx.tour.findFirst({
        where: { id, providerId: user.provider?.id ?? "" },
        include: {
          images: true,
          stops: { orderBy: { position: "asc" } },
          provider: {
            include: {
              verifications: true,
              user: { select: { suspendedAt: true, roles: { select: { role: true } } } },
            },
          },
        },
      });
      if (!tour) throw new DomainError("Plan no encontrado.", 404);
      if (
        status === "PUBLISHED" &&
        (tour.provider.user.suspendedAt ||
          !tour.provider.user.roles.some((role) => role.role === "PROVIDER"))
      )
        throw new DomainError("Tu acceso de creador requiere revisión administrativa.", 403);
      if (status === "PUBLISHED" && tour.moderationBlockedAt)
        throw new DomainError("Este plan requiere revisión administrativa antes de publicar.", 403);
      if (status === "PAUSED" && tour.status !== "PUBLISHED")
        throw new DomainError("Solo puedes retirar un plan publicado.", 409);
      if (status === "PUBLISHED") {
        if (tour.status !== "PUBLISHED") requireEnabled(
          (await lockedOperationalSettings(tx)).providerPublishingEnabled,
          "La publicación de nuevos planes está temporalmente pausada.",
        );
        tourInput.parse({
          ...Object.fromEntries(
            [
              "name",
              "city",
              "area",
              "categoryId",
              "description",
              "durationMinutes",
              "priceCop",
              "minGuests",
              "maxGuests",
              "languages",
              "includes",
              "excludes",
              "recommendations",
              "cancellationPolicy",
            ].map((k) => [k, tour[k as keyof typeof tour]]),
          ),
          stops: tour.stops.map(
            ({
              name,
              description,
              durationMinutes,
              address,
              latitude,
              longitude,
            }) => ({
              name,
              description,
              durationMinutes,
              address,
              latitude,
              longitude,
            }),
          ),
        });
        assertPublishable(
          tour.provider,
          tour.images.length + (tour.coverPhotoUrl ? 1 : 0),
        );
        const terms = await requiredLegal("PROVIDER_TERMS", tx);
        const accepted = await tx.legalAcceptance.findFirst({ where: {
          userId: user.id, legalDocumentVersionId: terms.id, context: "PROVIDER_PUBLISH",
        } });
        if (!accepted && (!legal?.accepted || legal.versionId !== terms.id)) throw new ProviderTermsRequired(terms.id);
        if (!accepted) await tx.legalAcceptance.create({ data: {
          userId: user.id, legalDocumentVersionId: terms.id, context: "PROVIDER_PUBLISH",
        } });
      }
      return tx.tour.update({
        where: { id },
        data: {
          status,
          publishedAt: status === "PUBLISHED" ? new Date() : tour.publishedAt,
          version: { increment: 1 },
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
}

export async function saveCover(tourId: string, uploadId: string) {
  const user = await providerActor();
  await limitActor(user.id, "tour-write", 20);
  return db().$transaction(
    async (tx) => {
      const tour = await tx.tour.findFirst({
        where: { id: tourId, providerId: user.provider.id },
      });
      if (!tour) throw new DomainError("Plan no encontrado.", 404);
      await attachCover(tx, tourId, uploadId, user.provider.id);
      await tx.tour.update({
        where: { id: tourId },
        data: { status: "DRAFT", version: { increment: 1 } },
      });
    },
    { isolationLevel: "Serializable" },
  );
}

export async function deleteOwnedTour(id: string) {
  const user = await providerActor();
  await limitActor(user.id, "tour-write", 20);
  try {
    await db().$transaction(
      async (tx) => {
        const plan = await tx.tour.findFirst({
          where: { id, providerId: user.provider.id },
        });
        if (!plan) throw new DomainError("Plan no encontrado.", 404);
        await assertNoPlanHistory(tx, id);
        await removePlanRows(tx, id);
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    rethrowPlanDeletion(error);
  }
}
