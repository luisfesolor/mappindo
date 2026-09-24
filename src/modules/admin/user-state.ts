import "server-only";
import { z } from "zod";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { missingProviderApproval } from "@/modules/tours/policy";
const common = {
  reason: z.string().trim().max(2000).default(""),
  expected: z.string().max(30),
};
export const userStateInput = z.discriminatedUnion("operation", [
  z
    .object({
      ...common,
      operation: z.literal("ROLE"),
      role: z.enum(["PROVIDER", "ADMIN"]),
      enabled: z.boolean(),
    })
    .strict(),
  z
    .object({
      ...common,
      operation: z.literal("TYPE"),
      type: z.enum(["LOCAL_HOST", "PROFESSIONAL_GUIDE"]),
    })
    .strict(),
  z
    .object({
      ...common,
      operation: z.literal("VERIFICATION"),
      kind: z.enum(["IDENTITY", "PROFESSIONAL"]),
      status: z.enum(["NOT_STARTED", "PENDING", "APPROVED", "REJECTED"]),
    })
    .strict(),
]);
export async function changeUserState(
  actorId: string,
  id: string,
  input: z.infer<typeof userStateInput>,
) {
  await db().$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${id} FOR UPDATE`;
      const user = await tx.user.findUnique({
        where: { id },
        include: {
          roles: true,
          provider: {
            include: {
              verifications: {
                include: { _count: { select: { documents: true } } },
              },
            },
          },
        },
      });
      if (!user) throw new DomainError("Usuario no encontrado.", 404);
      let before: string;
      let after: string;
      let pause = false;
      const profile = user.provider;
      if (input.operation === "ROLE") {
        before = String(user.roles.some((r) => r.role === input.role));
        after = String(input.enabled);
        if (before !== input.expected || before === after)
          throw new DomainError(
            "Los roles cambiaron. Actualiza el detalle.",
            409,
          );
        if (input.role === "ADMIN" && !input.enabled) {
          if (actorId === id)
            throw new DomainError(
              "No puedes quitarte tu propio rol de administrador.",
              403,
            );
          const remaining = await tx.user.count({
            where: {
              id: { not: id },
              suspendedAt: null,
              emailVerified: true,
              roles: { some: { role: "ADMIN" } },
            },
          });
          if (remaining < 1)
            throw new DomainError(
              "Debe permanecer al menos un administrador activo.",
              409,
            );
        }
        if (!input.enabled && input.reason.length < 5)
          throw new DomainError(
            "Explica la razón de la revocación (mínimo 5 caracteres).",
            422,
          );
        if (input.role === "PROVIDER" && input.enabled && !profile)
          throw new DomainError(
            "Primero debe completar su perfil de guía o anfitrión.",
            409,
          );
        if (input.enabled)
          await tx.userRole.create({ data: { userId: id, role: input.role } });
        else
          await tx.userRole.delete({
            where: { userId_role: { userId: id, role: input.role } },
          });
        pause = input.role === "PROVIDER" && !input.enabled;
      } else {
        if (!profile)
          throw new DomainError(
            "Este usuario no tiene perfil de creador.",
            409,
          );
        if (input.operation === "TYPE") {
          before = profile.type;
          after = input.type;
          if (before !== input.expected || before === after)
            throw new DomainError(
              "El tipo de creador cambió. Actualiza el detalle.",
              409,
            );
          await tx.providerProfile.update({
            where: { id: profile.id },
            data: { type: input.type },
          });
          if (input.type === "PROFESSIONAL_GUIDE")
            await tx.providerVerification.upsert({
              where: {
                providerId_kind: {
                  providerId: profile.id,
                  kind: "PROFESSIONAL",
                },
              },
              create: {
                providerId: profile.id,
                kind: "PROFESSIONAL",
                status: "NOT_STARTED",
              },
              update: {},
            });
          pause = Boolean(
            missingProviderApproval({
              type: input.type,
              verifications: profile.verifications,
            }),
          );
        } else {
          if (actorId === id)
            throw new DomainError(
              "Otro administrador debe revisar tus verificaciones.",
              403,
            );
          if (
            input.kind === "PROFESSIONAL" &&
            profile.type !== "PROFESSIONAL_GUIDE"
          )
            throw new DomainError(
              "La credencial profesional no aplica a anfitriones.",
              409,
            );
          const v = profile.verifications.find((v) => v.kind === input.kind);
          before = v?.status ?? "NOT_STARTED";
          after = input.status;
          if (before !== input.expected || before === after)
            throw new DomainError(
              "La verificación cambió. Actualiza el detalle.",
              409,
            );
          if (input.status === "REJECTED" && input.reason.length < 5)
            throw new DomainError(
              "Explica la razón del rechazo (mínimo 5 caracteres).",
              422,
            );
          if (input.status === "APPROVED" && (!v || v._count.documents === 0))
            throw new DomainError(
              "No se puede aprobar sin documentos cargados.",
              409,
            );
          const data = {
            status: input.status,
            reviewedAt: new Date(),
            reviewedById: actorId,
            ...(input.status === "REJECTED"
              ? { publicFeedback: input.reason }
              : {}),
          };
          await tx.providerVerification.upsert({
            where: {
              providerId_kind: { providerId: profile.id, kind: input.kind },
            },
            create: { providerId: profile.id, kind: input.kind, ...data },
            update: data,
          });
          pause = Boolean(
            missingProviderApproval({
              type: profile.type,
              verifications: profile.verifications.map((verification) =>
                verification.kind === input.kind
                  ? { ...verification, status: input.status }
                  : verification,
              ),
            }),
          );
        }
      }
      if (pause && profile)
        await tx.tour.updateMany({
          where: { providerId: profile.id, status: "PUBLISHED" },
          data: { status: "PAUSED", version: { increment: 1 } },
        });
      await tx.adminAction.create({
        data: {
          actorId,
          action: `USER_${input.operation}_CHANGED`,
          targetId: id,
          note: JSON.stringify({
            field:
              input.operation === "ROLE"
                ? input.role
                : input.operation === "VERIFICATION"
                  ? input.kind
                  : "type",
            before,
            after,
            reason: input.reason,
          }),
        },
      });
    },
    { isolationLevel: "Serializable" },
  );
}
