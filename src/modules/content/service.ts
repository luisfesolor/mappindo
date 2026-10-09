import { tourPhoto } from "@/modules/tours/presentation";
import "server-only";
import { db } from "@/lib/db";
import { admin } from "@/modules/auth/authorization";
import { avatarSelect } from "@/modules/auth/avatars";
import { DomainError } from "@/lib/errors";
import { homeDefaults, homeMutationInput } from "./home";

export const eligibleFeatured = {
  status: "PUBLISHED" as const,
  moderationBlockedAt: null,
  provider: { user: { suspendedAt: null } },
};
export async function readHomeContent() {
  const [record, slots] = await Promise.all([
    db().homeContent.findUnique({ where: { id: "home" } }),
    db().homeFeaturedPlan.findMany({
      where: { tour: eligibleFeatured },
      orderBy: { position: "asc" },
      take: 3,
      include: {
        tour: {
          include: {
            provider: { include: { user: { select: avatarSelect } } },
            images: { orderBy: { position: "asc" }, take: 1 },
          },
        },
      },
    }),
  ]);
  return {
    copy: record ?? homeDefaults,
    manual: slots.map((slot) => slot.tour),
  };
}
export async function readAdminHome() {
  await admin();
  const [record, slots] = await Promise.all([
    db().homeContent.findUnique({ where: { id: "home" } }),
    db().homeFeaturedPlan.findMany({
      orderBy: { position: "asc" },
      include: {
        tour: {
          select: {
            id: true,
            name: true,
            city: true,
            status: true,
            moderationBlockedAt: true,
            coverPhotoUrl: true,
            images: { orderBy: { position: "asc" }, take: 1 },
            provider: { select: { displayName: true, user: { select: { suspendedAt: true } } } },
          },
        },
      },
    }),
  ]);
  const copy = Object.fromEntries(
    Object.keys(homeDefaults).map((key) => [
      key,
      (record ?? homeDefaults)[key as keyof typeof homeDefaults],
    ]),
  ) as typeof homeDefaults;
  return {
    copy,
    selected: slots.map(({ tour }) => ({
      id: tour.id,
      name: tour.name,
      city: tour.city,
      image: tourPhoto(tour),
      host: tour.provider.displayName,
      eligible: tour.status === "PUBLISHED" && !tour.moderationBlockedAt && !tour.provider.user.suspendedAt,
    })),
  };
}
export async function searchFeaturedPlans(query: string) {
  await admin();
  const plans = await db().tour.findMany({
    where: {
      ...eligibleFeatured,
      ...(query
        ? {
            OR: [
              { name: { contains: query, mode: "insensitive" as const } },
              { city: { contains: query, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    select: { id: true, name: true, city: true, coverPhotoUrl: true, images: { orderBy: { position: "asc" }, take: 1 }, provider: { select: { displayName: true } } },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 20,
  });
  return plans.map(plan=>({id:plan.id,name:plan.name,city:plan.city,image:tourPhoto(plan),host:plan.provider.displayName}));
}
export async function saveHomeContent(input: unknown) {
  const actor = await admin();
  const data = homeMutationInput.parse(input);
  try {
    await db().$transaction(
      async (tx) => {
        if (data.kind === "copy") {
          await tx.homeContent.upsert({
            where: { id: "home" },
            create: { id: "home", ...data.copy },
            update: data.copy,
          });
        } else {
          const count = await tx.tour.count({
            where: { ...eligibleFeatured, id: { in: data.ids } },
          });
          if (count !== data.ids.length)
            throw new DomainError(
              "Algún plan dejó de estar disponible. Retíralo o reemplázalo antes de guardar.",
              409,
            );
          await tx.homeFeaturedPlan.deleteMany({});
          if (data.ids.length)
            await tx.homeFeaturedPlan.createMany({
              data: data.ids.map((tourId, index) => ({
                tourId,
                position: index + 1,
              })),
            });
        }
        await tx.adminAction.create({
          data: {
            actorId: actor.id,
            action:
              data.kind === "copy"
                ? "HOME_CONTENT_UPDATED"
                : "HOME_FEATURED_UPDATED",
            targetId: "home",
            note:
              data.kind === "copy"
                ? "Actualización de los textos editoriales del Home."
                : JSON.stringify({ orderedPlanIds: data.ids }),
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    if (
      error &&
      typeof error === "object" &&
      "code" in error &&
      ["P2034", "P2002", "P2003"].includes(String(error.code))
    )
      throw new DomainError(
        "El contenido cambió mientras guardabas. Revisa la selección e inténtalo de nuevo.",
        409,
      );
    throw error;
  }
}
