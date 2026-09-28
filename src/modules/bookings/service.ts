import "server-only";
import { db } from "@/lib/db";
import { actor, providerActor } from "@/modules/auth/authorization";
import { DomainError } from "@/lib/errors";
import { limitActor } from "@/lib/rate-limit";
import { quote } from "@/modules/payments/domain";
import {
  activeStatuses,
  bookingInput,
  departureChange,
  departureInput,
  validateReservation,
} from "./domain";
import { notifyBooking } from "./email";
import type { Prisma } from "@/generated/prisma/client";
import { requiredLegal } from "@/modules/legal/service";
import { lockedOperationalSettings, requireEnabled } from "@/modules/platform/operations";

// No commission is collected in V1. A configured rate is snapshotted, never charged here.
function commissionBps() {
  const value = Number(process.env.BOOKING_COMMISSION_BPS ?? 0);
  if (!Number.isInteger(value) || value < 0 || value > 10000)
    throw new Error("Invalid booking commission configuration");
  return value;
}
// All booking/departure writes lock Tour first, then Departure. Tour edits and
// moderation also lock/update Tour, so publication and price cannot race this read.
async function lockTour(tx: Prisma.TransactionClient, tourId: string) {
  await tx.$queryRaw`SELECT id FROM "Tour" WHERE id = ${tourId} FOR UPDATE`;
}
async function ownedTour(
  tx: Prisma.TransactionClient,
  tourId: string,
  providerId: string,
) {
  await lockTour(tx, tourId);
  const tour = await tx.tour.findFirst({ where: { id: tourId, providerId } });
  if (!tour) throw new DomainError("Plan no encontrado.", 404);
  return tour;
}
function future(startsAt: Date) {
  if (startsAt <= new Date())
    throw new DomainError("Elige una fecha y hora futuras.");
}
function duplicate(error: unknown): never {
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  )
    throw new DomainError("Ya existe una salida para esa fecha y hora.", 409);
  throw error;
}
export async function createDeparture(tourId: string, input: unknown) {
  const user = await providerActor();
  await limitActor(user.id, "departures", 30);
  const data = departureInput.parse(input);
  const startsAt = new Date(data.startsAt);
  future(startsAt);
  try {
    return await db().$transaction(async (tx) => {
      const tour = await ownedTour(tx, tourId, user.provider.id);
      if (tour.status !== "PUBLISHED")
        throw new DomainError("Publica el plan antes de crear salidas.", 409);
      if (data.capacity < tour.minGuests || data.capacity > tour.maxGuests)
        throw new DomainError(
          `La capacidad debe estar entre ${tour.minGuests} y ${tour.maxGuests}.`,
        );
      return tx.tourDeparture.create({
        data: {
          tourId,
          startsAt,
          capacity: data.capacity,
          timezone: "America/Bogota",
        },
      });
    });
  } catch (error) {
    duplicate(error);
  }
}
export async function changeDeparture(
  tourId: string,
  id: string,
  input: unknown,
  remove = false,
) {
  const user = await providerActor();
  await limitActor(user.id, "departures", 30);
  const data = remove ? null : departureChange.parse(input);
  try {
    return await db().$transaction(async (tx) => {
      const tour = await ownedTour(tx, tourId, user.provider.id);
      await tx.$queryRaw`SELECT id FROM "TourDeparture" WHERE id = ${id} FOR UPDATE`;
      const d = await tx.tourDeparture.findFirst({
        where: { id, tourId },
        include: { _count: { select: { bookings: true } } },
      });
      if (!d) throw new DomainError("Salida no encontrada.", 404);
      future(d.startsAt);
      if (remove) {
        if (d._count.bookings || d.reservedSeats)
          throw new DomainError(
            "Esta salida tiene reservas y no puede eliminarse.",
            409,
          );
        return tx.tourDeparture.delete({ where: { id } });
      }
      if (data && "blocked" in data)
        return tx.tourDeparture.update({ where: { id }, data });
      if (!data || !("startsAt" in data))
        throw new DomainError("Revisa los datos.");
      const startsAt = new Date(data.startsAt);
      future(startsAt);
      if (d._count.bookings && startsAt.getTime() !== d.startsAt.getTime())
        throw new DomainError(
          "No puedes cambiar la fecha de una salida con reservas.",
          409,
        );
      if (
        data.capacity < Math.max(d.reservedSeats, tour.minGuests) ||
        data.capacity > tour.maxGuests
      )
        throw new DomainError(
          "La capacidad debe respetar los cupos reservados y los límites del plan.",
        );
      return tx.tourDeparture.update({
        where: { id },
        data: { capacity: data.capacity, startsAt },
      });
    });
  } catch (error) {
    duplicate(error);
  }
}
export async function reserve(input: unknown) {
  const user = await actor();
  await limitActor(user.id, "booking", 12);
  const data = bookingInput.parse(input);
  const booking = await db().$transaction(async (tx) => {
    const ref = await tx.tourDeparture.findUnique({
      where: { id: data.departureId },
      select: { tourId: true },
    });
    if (!ref) throw new DomainError("Salida no encontrada.", 404);
    await lockTour(tx, ref.tourId);
    requireEnabled((await lockedOperationalSettings(tx)).bookingsEnabled,
      "Las nuevas reservas están temporalmente pausadas.");
    await tx.$queryRaw`SELECT id FROM "TourDeparture" WHERE id = ${data.departureId} FOR UPDATE`;
    const d = await tx.tourDeparture.findUnique({
      where: { id: data.departureId },
      include: {
        tour: {
          include: {
            provider: {
              include: {
                verifications: { select: { kind: true, status: true } },
                user: { select: { suspendedAt: true, roles: { select: { role: true } } } },
              },
            },
          },
        },
      },
    });
    if (!d) throw new DomainError("Salida no encontrada.", 404);
    validateReservation(d, user.id, data.guests);
    const risk = await requiredLegal("RISK_ACKNOWLEDGEMENT", tx);
    if (data.riskDocumentVersionId !== risk.id)
      throw new DomainError("El reconocimiento de riesgos cambió. Vuelve a leer la versión vigente.", 409);
    const previous = await tx.booking.findFirst({
      where: {
        departureId: d.id,
        userId: user.id,
        status: { in: [...activeStatuses] },
      },
    });
    if (previous)
      throw new DomainError(
        "Ya tienes una reserva para esta salida. Consúltala en Mis reservas.",
        409,
      );
    const result = await tx.booking.create({
      data: {
        userId: user.id,
        tourId: d.tourId,
        departureId: d.id,
        status: "CONFIRMED",
        ...quote(d.tour.priceCop, data.guests, commissionBps()),
        policySnapshot: d.tour.cancellationPolicy,
      },
    });
    await tx.legalAcceptance.create({ data: {
      userId: user.id, legalDocumentVersionId: risk.id, context: "BOOKING_RISK", bookingId: result.id,
      contextSnapshot: {
        tourId: d.tourId, tourName: d.tour.name, tourVersion: d.tour.version,
        providerId: d.tour.providerId, providerName: d.tour.provider.displayName,
        providerType: d.tour.provider.type, departureId: d.id,
        startsAt: d.startsAt.toISOString(), timezone: d.timezone,
        meetingPoint: (await tx.tourStop.findFirst({ where: { tourId: d.tourId, position: 0 } }))?.name ?? null,
        guests: data.guests, unitPriceCop: result.unitPriceCop, totalCop: result.totalCop,
        cancellationPolicy: result.policySnapshot,
      },
    } });
    await tx.tourDeparture.update({
      where: { id: d.id },
      data: { reservedSeats: { increment: data.guests } },
    });
    return result;
  });
  // SMTP runs only after COMMIT; a failed email must never turn success into a retry.
  await notifyBooking(booking.id);
  return booking;
}

export async function cancelBooking(id: string) {
  const user = await actor();
  await limitActor(user.id, "cancel-booking", 12);
  const result = await db().$transaction(async (tx) => {
    const ref = await tx.booking.findFirst({
      where: { id, userId: user.id },
      select: { tourId: true, departureId: true },
    });
    if (!ref) throw new DomainError("Reserva no encontrada.", 404);
    await lockTour(tx, ref.tourId);
    await tx.$queryRaw`SELECT id FROM "TourDeparture" WHERE id = ${ref.departureId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${id} FOR UPDATE`;
    const booking = await tx.booking.findFirst({
      where: { id, userId: user.id },
      include: { departure: true },
    });
    if (!booking) throw new DomainError("Reserva no encontrada.", 404);
    // Retries acknowledge the existing result, without releasing seats or emailing twice.
    if (booking.status === "CANCELLED") return { changed: false, id };
    if (booking.status !== "CONFIRMED")
      throw new DomainError("Esta reserva no se puede cancelar.", 409);
    if (booking.departure.startsAt <= new Date())
      throw new DomainError(
        "La salida ya comenzó y no se puede cancelar.",
        409,
      );
    const released = await tx.tourDeparture.updateMany({
      where: {
        id: booking.departureId,
        reservedSeats: { gte: booking.guests },
      },
      data: { reservedSeats: { decrement: booking.guests } },
    });
    if (released.count !== 1)
      throw new DomainError(
        "No pudimos liberar los cupos. Contacta con Mappindo.",
        409,
      );
    await tx.booking.update({ where: { id }, data: { status: "CANCELLED" } });
    return { changed: true, id };
  });
  if (result.changed) await notifyBooking(id, "CANCELLED");
  return { id, status: "CANCELLED" as const };
}
export async function completeBooking(id: string) {
  const user = await providerActor();
  await limitActor(user.id, "complete-booking", 30);
  return db().$transaction(async (tx) => {
    const ref = await tx.booking.findFirst({
      where: { id, tour: { providerId: user.provider!.id } },
      select: { tourId: true, departureId: true },
    });
    if (!ref) throw new DomainError("Reserva no encontrada.", 404);
    await lockTour(tx, ref.tourId);
    await tx.$queryRaw`SELECT id FROM "TourDeparture" WHERE id = ${ref.departureId} FOR UPDATE`;
    await tx.$queryRaw`SELECT id FROM "Booking" WHERE id = ${id} FOR UPDATE`;
    const b = await tx.booking.findFirst({
      where: { id, tour: { providerId: user.provider!.id } },
      include: { departure: true },
    });
    if (!b) throw new DomainError("Reserva no encontrada.", 404);
    if (b.status === "COMPLETED" && b.completedAt)
      return { id, status: b.status, completedAt: b.completedAt };
    if (b.status !== "CONFIRMED")
      throw new DomainError(
        "Esta reserva no se puede marcar como realizada.",
        409,
      );
    if (b.departure.startsAt > new Date())
      throw new DomainError("La salida todavía no ha comenzado.", 409);
    return tx.booking.update({
      where: { id },
      data: { status: "COMPLETED", completedAt: new Date() },
      select: { id: true, status: true, completedAt: true },
    });
  });
}
