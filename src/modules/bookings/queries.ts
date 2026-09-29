import "server-only";
import { db } from "@/lib/db";
import { actor, providerActor } from "@/modules/auth/authorization";
import type { Prisma } from "@/generated/prisma/client";

export const bookingInclude = {
  review: { select: { rating: true, body: true, status: true } },
  departure: true,
  tour: {
    include: {
      provider: { select: { id: true, displayName: true } },
      stops: { orderBy: { position: "asc" }, take: 1 },
      images: { orderBy: { position: "asc" }, take: 1 },
    },
  },
} satisfies Prisma.BookingInclude;
export async function availableDepartures(tourId: string, minGuests: number) {
  return db()
    .tourDeparture.findMany({
      where: {
        tourId,
        startsAt: { gt: new Date() },
        blocked: false,
        tour: {
          status: "PUBLISHED",
          provider: { user: { suspendedAt: null } },
        },
      },
      select: {
        id: true,
        startsAt: true,
        timezone: true,
        capacity: true,
        reservedSeats: true,
      },
      orderBy: { startsAt: "asc" },
      take: 100,
    })
    .then((rows) =>
      rows.filter((d) => d.capacity - d.reservedSeats >= minGuests),
    );
}
export async function myBooking(id: string) {
  const user = await actor();
  return db().booking.findFirst({
    where: { id, userId: user.id },
    include: bookingInclude,
  });
}
export async function bookingsForAccount(
  received: boolean,
  past: boolean,
  page: number,
  cancelled = false,
) {
  const user = received ? await providerActor() : await actor();
  return db().booking.findMany({
    where: {
      ...(received
        ? { tour: { providerId: user.provider!.id } }
        : { userId: user.id }),
      ...(cancelled
        ? { status: "CANCELLED" }
        : {
            status: { not: "CANCELLED" },
            departure: {
              startsAt: past ? { lt: new Date() } : { gte: new Date() },
            },
          }),
    },
    include: {
      ...bookingInclude,
      ...(received ? { user: { select: { name: true } } } : {}),
    },
    orderBy: [
      { departure: { startsAt: past || cancelled ? "desc" : "asc" } },
      { id: "asc" },
    ],
    take: 21,
    skip: page * 20,
  });
}
