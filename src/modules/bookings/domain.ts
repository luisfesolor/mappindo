import { z } from "zod";
import { DomainError } from "@/lib/errors";
import { missingProviderApproval } from "@/modules/tours/policy";

export const bookingInput = z
  .object({
    departureId: z.string().min(1).max(100),
    guests: z.number().int().min(1).max(50),
    riskDocumentVersionId: z.string().min(1),
    acceptRiskAcknowledgement: z.literal(true),
  })
  .strict();
export const departureInput = z
  .object({
    startsAt: z.iso.datetime({ offset: true }),
    capacity: z.number().int().min(1).max(50),
  })
  .strict();
export const departureChange = z.union([
  departureInput,
  z.object({ blocked: z.boolean() }).strict(),
]);
export const activeStatuses = [
  "PENDING_PAYMENT",
  "CONFIRMED",
  "COMPLETED",
] as const;
export function validateReservation(
  d: {
    startsAt: Date;
    blocked: boolean;
    capacity: number;
    reservedSeats: number;
    tour: {
      status: string;
      moderationBlockedAt: Date | null;
      minGuests: number;
      maxGuests: number;
      provider: {
        userId: string;
        type: string;
        verifications: { kind: string; status: string }[];
        user: { suspendedAt: Date | null; roles: { role: string }[] };
      };
    };
  },
  userId: string,
  guests: number,
) {
  if (d.tour.provider.userId === userId)
    throw new DomainError("No puedes reservar tu propio plan.", 403);
  if (
    d.tour.status !== "PUBLISHED" ||
    d.tour.moderationBlockedAt ||
    d.tour.provider.user.suspendedAt
  )
    throw new DomainError("Este plan no está disponible para reservar.", 409);
  if (
    !d.tour.provider.user.roles.some((role) => role.role === "PROVIDER") ||
    missingProviderApproval(d.tour.provider)
  )
    throw new DomainError("Este plan no está disponible para reservar.", 409);
  if (d.startsAt <= new Date() || d.blocked)
    throw new DomainError("Esta salida ya no está disponible.", 409);
  if (
    !Number.isInteger(guests) ||
    guests < d.tour.minGuests ||
    guests > d.tour.maxGuests
  )
    throw new DomainError(
      `Elige entre ${d.tour.minGuests} y ${d.tour.maxGuests} personas.`,
    );
  if (guests > d.capacity - d.reservedSeats)
    throw new DomainError(
      "No quedan suficientes cupos. Elige otra fecha o menos personas.",
      409,
    );
}
export function departureDate(
  value: string | Date,
  timezone = "America/Bogota",
) {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "full",
    timeStyle: "short",
    timeZone: timezone,
  }).format(new Date(value));
}
export function money(value: number) {
  return `$${value.toLocaleString("es-CO")} COP`;
}
export const bookingLabels = {
  PENDING_PAYMENT: "Pendiente de pago",
  CONFIRMED: "Reserva confirmada",
  COMPLETED: "Realizada",
  CANCELLED: "Cancelada",
  EXPIRED: "Vencida",
};
