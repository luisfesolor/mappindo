import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, jsonInput, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
import { limitActor } from "@/lib/rate-limit";
import { ZodError } from "zod";
import { uploadInput, MAX_UPLOAD_MESSAGE } from "@/modules/storage/validation";
import { presignUpload, remove } from "@/modules/storage/s3";
export const runtime = "nodejs";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "upload", 20);
    const data = uploadInput.parse(await jsonInput(request));
    if (
      !["AVATAR", "COVER"].includes(data.kind) &&
      (!user.provider || !user.roles.some((r) => r.role === "PROVIDER"))
    )
      throw new DomainError("Completa tu perfil de guía o anfitrión.", 403);
    if (
      ["AVATAR", "COVER", "PHOTO"].includes(data.kind) &&
      (!process.env.S3_PUBLIC_BUCKET ||
        !process.env.S3_PUBLIC_ORIGIN?.startsWith("https://"))
    ) {
      throw new DomainError(
        "La carga de fotos todavía no está habilitada.",
        503,
      );
    }
    if (
      data.tourId &&
      !(await db().tour.findFirst({
        where: { id: data.tourId, providerId: user.provider?.id ?? user.id },
      }))
    )
      throw new DomainError("Plan no encontrado.", 404);
    if (
      data.kind === "PROFESSIONAL" &&
      user.provider?.type !== "PROFESSIONAL_GUIDE"
    )
      throw new DomainError(
        "Este documento corresponde a guías profesionales.",
      );
    if (data.kind === "IDENTITY" || data.kind === "PROFESSIONAL") {
      const v = await db().providerVerification.findUnique({
        where: {
          providerId_kind: {
            providerId: user.provider?.id ?? user.id,
            kind: data.kind,
          },
        },
        include: { _count: { select: { documents: true } } },
      });
      if (!v || v.status === "APPROVED" || v._count.documents >= 5)
        throw new DomainError(
          "La solicitud ya está aprobada o alcanzó el máximo de cinco documentos.",
        );
    }
    const temporaryKey = `pending/${user.provider?.id ?? user.id}/${crypto.randomUUID()}`;
    const url = await presignUpload(
      temporaryKey,
      data.mimeType,
      data.sizeBytes,
    );
    const intent = await db().uploadIntent.create({
      data: {
        ownerId: user.id,
        providerId: user.provider?.id ?? user.id,
        kind: data.kind,
        tourId: data.tourId,
        originalName: data.name,
        description: data.description,
        mimeType: data.mimeType,
        sizeBytes: data.sizeBytes,
        temporaryKey,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000),
      },
    });
    return Response.json(
      { id: intent.id, url },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (
      error instanceof ZodError &&
      error.issues.some((issue) => issue.path[0] === "sizeBytes")
    )
      return failure(new DomainError(MAX_UPLOAD_MESSAGE, 422));
    return failure(error);
  }
}
export async function DELETE(request: Request) {
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "upload", 20);
    const data = (await jsonInput(request)) as {
      kind?: string;
      tourId?: string;
    };
    if (!data.kind || !["AVATAR", "COVER"].includes(data.kind))
      throw new DomainError(
        "Solo puedes eliminar tu foto de perfil desde aquí.",
      );
    if (data.kind === "COVER") {
      const old = user.coverKey;
      await db().user.update({
        where: { id: user.id },
        data: { coverKey: null, coverMode: "PRESET" },
      });
      if (old) await remove(old, false).catch(() => {});
      return Response.json({ ok: true });
    }
    const old = user.photoKey;
    await db().$transaction(async (tx) => {
      await tx.user.update({
        where: { id: user.id },
        data: { photoKey: null, image: null, avatarMode: "PRESET" },
      });
      if (user.provider)
        await tx.providerProfile.update({
          where: { id: user.provider.id },
          data: { photoKey: null, photoUrl: "" },
        });
    });
    if (old) await remove(old, false).catch(() => {});
    return Response.json({ ok: true });
  } catch (error) {
    return failure(error);
  }
}
