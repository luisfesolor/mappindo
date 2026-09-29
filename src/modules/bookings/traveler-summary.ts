import "server-only";
import { db } from "@/lib/db";
import { actor } from "@/modules/auth/authorization";

/** The account is always resolved from the verified server session. */
export async function travelerSummary() {
  const user = await actor();
  const database = db();
  const [savedCount, bookingCount, nextBooking] = await Promise.all([
    database.savedPlan.count({ where: { userId: user.id } }),
    database.booking.count({ where: { userId: user.id } }),
    database.booking.findFirst({
      where: {
        userId: user.id,
        status: "CONFIRMED",
        departure: { startsAt: { gte: new Date() } },
      },
      orderBy: [{ departure: { startsAt: "asc" } }, { id: "asc" }],
      select: {
        id: true,
        guests: true,
        departure: { select: { startsAt: true, timezone: true } },
        tour: { select: { name: true, city: true } },
      },
    }),
  ]);
  return { savedCount, bookingCount, nextBooking };
}
