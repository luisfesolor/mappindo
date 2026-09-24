import { z } from "zod";
import { admin } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
import { requiresVerification } from "@/modules/tours/policy";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  try {
    mutationOrigin(request);
    const user = await admin();
    const { id } = await context.params;
    const { status, note, feedback } = z
      .object({
        status: z.enum(["APPROVED", "REJECTED"]),
        note: z.string().trim().min(5).max(2000),
        feedback: z.string().trim().max(1000).optional(),
      })
      .strict()
      .refine(
        (value) =>
          value.status !== "REJECTED" || (value.feedback?.length ?? 0) >= 5,
        {
          message: "Explica la razón del rechazo (mínimo 5 caracteres).",
          path: ["feedback"],
        },
      )
      .parse(await jsonInput(request));
    await db().$transaction(
      async (tx) => {
        const verification = await tx.providerVerification.findUnique({
          where: { id },
          include: { provider: true, documents: true },
        });
        if (
          !verification ||
          verification.status !== "PENDING" ||
          verification.documents.length === 0
        )
          throw new DomainError(
            "La solicitud no está pendiente de revisión.",
            409,
          );
        if (verification.provider.userId === user.id)
          throw new DomainError(
            "Otro administrador debe revisar tus documentos.",
            403,
          );
        if (
          verification.kind === "PROFESSIONAL" &&
          verification.provider.type !== "PROFESSIONAL_GUIDE"
        )
          throw new DomainError(
            "La credencial profesional no aplica a anfitriones.",
            409,
          );
        await tx.providerVerification.update({
          where: { id },
          data: {
            status,
            internalNote: note,
            publicFeedback: feedback || null,
            reviewedById: user.id,
            reviewedAt: new Date(),
          },
        });
        if (
          status === "REJECTED" &&
          requiresVerification(verification.provider.type, verification.kind)
        )
          await tx.tour.updateMany({
            where: { providerId: verification.providerId, status: "PUBLISHED" },
            data: { status: "PAUSED" },
          });
        await tx.adminAction.create({
          data: {
            actorId: user.id,
            action: `VERIFICATION_${status}`,
            targetId: id,
            note,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
