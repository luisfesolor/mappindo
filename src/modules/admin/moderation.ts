import "server-only";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { z } from "zod";
export const moderationInput = z
  .object({
    action: z.enum(["PAUSE", "REPUBLISH", "SUSPEND", "REACTIVATE"]),
    reason: z.string().trim().min(5).max(2000),
  })
  .strict();
export async function moderate(
  actorId: string,
  target: "plans" | "users",
  id: string,
  data: z.infer<typeof moderationInput>,
) {
  if ((target === "plans") !== ["PAUSE", "REPUBLISH"].includes(data.action))
    throw new DomainError("Acción no válida.");
  if (target === "users" && actorId === id)
    throw new DomainError("No puedes moderar tu propia cuenta.", 403);
  await db().$transaction(
    async (tx) => {
      if (target === "plans") {
        const result = await tx.tour.updateMany({
          where: {
            id,
            status: data.action === "REPUBLISH" ? "PAUSED" : "PUBLISHED",
          },
          data:
            data.action === "REPUBLISH"
              ? { status: "PUBLISHED" }
              : { status: "PAUSED", version: { increment: 1 } },
        });
        if (result.count !== 1)
          throw new DomainError(
            "El plan cambió de estado o no existe. Actualiza la lista.",
            409,
          );
      } else {
        const user = await tx.user.findUnique({
          where: { id },
          include: { roles: true },
        });
        if (!user) throw new DomainError("Usuario no encontrado.", 404);
        if (user.roles.some((role) => role.role === "ADMIN"))
          throw new DomainError(
            "Este panel no permite suspender ni reactivar administradores.",
            403,
          );
        if ((data.action === "SUSPEND") === Boolean(user.suspendedAt))
          throw new DomainError("La cuenta ya tiene ese estado.", 409);
        await tx.user.update({
          where: { id },
          data: { suspendedAt: data.action === "SUSPEND" ? new Date() : null },
        });
        if (data.action === "SUSPEND")
          await tx.session.deleteMany({ where: { userId: id } });
      }
      await tx.adminAction.create({
        data: {
          actorId,
          action:
            target === "plans"
              ? data.action === "REPUBLISH"
                ? "PLAN_REPUBLISHED"
                : "PLAN_PAUSED"
              : data.action === "SUSPEND"
                ? "USER_SUSPENDED"
                : "USER_REACTIVATED",
          targetId: id,
          note: data.reason,
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
}
export const deletePlanInput = z
  .object({
    confirmed: z.literal(true),
    reason: z.string().trim().min(5).max(2000),
  })
  .strict();
const historyMessage =
  "Este plan tiene historial asociado y no puede eliminarse definitivamente. Puedes retirarlo para ocultarlo de Mappindo.";
export async function deletePlan(actorId: string, id: string, reason: string) {
  try {
    await db().$transaction(
      async (tx) => {
        const plan = await tx.tour.findUnique({
          where: { id },
          select: { id: true, name: true },
        });
        if (!plan) throw new DomainError("Plan no encontrado.", 404);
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
        await tx.adminAction.create({
          data: {
            actorId,
            action: "PLAN_DELETED",
            targetId: id,
            note: JSON.stringify({ name: plan.name, reason }),
          },
        });
        await tx.tourDeparture.deleteMany({
          where: { tourId: id, bookings: { none: {} }, reservedSeats: 0 },
        });
        await tx.uploadIntent.deleteMany({ where: { tourId: id } });
        // TourStop, TourImage and SavedPlan use database cascades.
        await tx.tour.delete({ where: { id } });
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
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
}
