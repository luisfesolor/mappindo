import "server-only";
import { db } from "@/lib/db";
import { admin } from "@/modules/auth/authorization";
import type { Prisma } from "@/generated/prisma/client";
const visible = { status: "VISIBLE" } as const;
export async function reviewReputation(booking: Prisma.BookingWhereInput) {
  const result = await db().review.aggregate({
    where: { ...visible, booking },
    _avg: { rating: true },
    _count: { id: true },
  });
  return { average: result._avg.rating, count: result._count.id };
}
export async function publicPlanReviews(tourId: string) {
  const [reputation, rows] = await Promise.all([
    reviewReputation({ tourId }),
    db().review.findMany({
      where: { ...visible, booking: { tourId } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
      select: {
        id: true,
        rating: true,
        body: true,
        createdAt: true,
        booking: {
          select: {
            user: {
              select: {
                name: true,
                avatarMode: true,
                avatarPresetId: true,
                photoKey: true,
              },
            },
          },
        },
      },
    }),
  ]);
  return { reputation, rows };
}
export async function adminReviews(filter: string, page: number) {
  await admin();
  return db().review.findMany({
    where:
      filter === "VISIBLE" || filter === "HIDDEN" ? { status: filter } : {},
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 51,
    skip: (Math.max(1, Math.min(10000, Math.floor(page))) - 1) * 50,
    include: {
      booking: {
        select: {
          user: { select: { name: true } },
          tour: {
            select: {
              id: true,
              name: true,
              citySlug: true,
              slug: true,
              provider: { select: { id: true, displayName: true } },
            },
          },
        },
      },
    },
  });
}
