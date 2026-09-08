import { limitActor } from "@/lib/rate-limit";
import "server-only";
import { db } from "@/lib/db";
import { actor } from "@/modules/auth/authorization";
import { DomainError } from "@/lib/errors";
import { tourInput, slugify } from "./schema";
import { assertPublishable } from "./policy";
export async function saveTour(input: unknown, id?: string) {
  const user = await actor();
  await limitActor(user.id, "tour-write", 20);
  if (!user.provider || !user.roles.some((r) => r.role === "PROVIDER"))
    throw new DomainError("Completa tu perfil de proveedor.", 403);
  const providerId = user.provider.id;
  const { stops, ...data } = tourInput.parse(input);
  const stopRows = stops.map((s, position) => ({ ...s, position }));
  return db().$transaction(
    async (tx) => {
      if (id) {
        const existing = await tx.tour.findFirst({ where: { id, providerId } });
        if (!existing) throw new DomainError("Experiencia no encontrada.", 404);
        await tx.tourStop.deleteMany({ where: { tourId: id } });
        return tx.tour.update({
          where: { id },
          data: {
            ...data,
            status: "DRAFT",
            version: { increment: 1 },
            stops: { create: stopRows },
          },
        });
      }
      return tx.tour.create({
        data: {
          ...data,
          providerId,
          citySlug: slugify(data.city),
          slug: `${slugify(data.name)}-${crypto.randomUUID().slice(0, 8)}`,
          stops: { create: stopRows },
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
}
export async function changeStatus(id: string, status: "PUBLISHED" | "PAUSED") {
  const user = await actor();
  await limitActor(user.id, "tour-write", 20);
  return db().$transaction(
    async (tx) => {
      const tour = await tx.tour.findFirst({
        where: { id, providerId: user.provider?.id ?? "" },
        include: {
          images: true,
          stops: true,
          provider: { include: { verifications: true } },
        },
      });
      if (!tour) throw new DomainError("Experiencia no encontrada.", 404);
      if (status === "PUBLISHED") {
        tourInput.parse({
          ...Object.fromEntries(
            [
              "name",
              "city",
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
            ({ name, description, durationMinutes, latitude, longitude }) => ({
              name,
              description,
              durationMinutes,
              latitude,
              longitude,
            }),
          ),
        });
        assertPublishable(tour.provider, tour.images.length);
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
