import "server-only";
import type { Prisma } from "@/generated/prisma/client";
import { DomainError } from "@/lib/errors";
const historyMessage =
  "Este plan tiene historial asociado y no puede eliminarse definitivamente. Puedes retirarlo para ocultarlo de Mappindo.";
export async function assertNoPlanHistory(
  tx: Prisma.TransactionClient,
  id: string,
) {
  // Payments, refunds, payouts and reviews require a Booking. Also check
  // bookings through departures, independent of their direct tourId.
  const bookings = await tx.booking.count({
    where: { OR: [{ tourId: id }, { departure: { tourId: id } }] },
  });
  const reservedDepartures = await tx.tourDeparture.count({
    where: { tourId: id, reservedSeats: { gt: 0 } },
  });
  if (bookings || reservedDepartures)
    throw new DomainError(historyMessage, 409);
}
export async function removePlanRows(tx: Prisma.TransactionClient, id: string) {
  await tx.tourDeparture.deleteMany({
    where: { tourId: id, bookings: { none: {} }, reservedSeats: 0 },
  });
  await tx.uploadIntent.deleteMany({ where: { tourId: id } });
  // TourStop, TourImage and SavedPlan use database cascades.
  await tx.tour.delete({ where: { id } });
}
export function rethrowPlanDeletion(error: unknown): never {
  const code =
    error && typeof error === "object" && "code" in error
      ? error.code
      : undefined;
  if (code === "P2003") throw new DomainError(historyMessage, 409);
  if (code === "P2034")
    throw new DomainError(
      "El plan cambió durante la operación. Actualiza y vuelve a intentarlo.",
      409,
    );
  throw error;
}
