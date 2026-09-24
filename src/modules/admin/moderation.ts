import {
  assertNoPlanHistory,
  removePlanRows,
  rethrowPlanDeletion,
} from "@/modules/tours/deletion";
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
            ...(data.action === "REPUBLISH"
              ? { moderationBlockedAt: { not: null } }
              : { status: "PUBLISHED", moderationBlockedAt: null }),
          },
          data:
            data.action === "REPUBLISH"
              ? { moderationBlockedAt: null }
              : { status: "PAUSED", moderationBlockedAt: new Date(), version: { increment: 1 } },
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
                ? "PLAN_UNBLOCKED"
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
export async function deletePlan(actorId: string, id: string, reason: string) {
  try {
    await db().$transaction(
      async (tx) => {
        const plan = await tx.tour.findUnique({
          where: { id },
          select: { id: true, name: true },
        });
        if (!plan) throw new DomainError("Plan no encontrado.", 404);
        await assertNoPlanHistory(tx, id);
        await tx.adminAction.create({
          data: {
            actorId,
            action: "PLAN_DELETED",
            targetId: id,
            note: JSON.stringify({ name: plan.name, reason }),
          },
        });
        await removePlanRows(tx, id);
      },
      { isolationLevel: "Serializable" },
    );
  } catch (error) {
    rethrowPlanDeletion(error);
  }
}
