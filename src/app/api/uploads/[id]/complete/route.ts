import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
import { readPending, put, remove, publicImage } from "@/modules/storage/s3";
import { normalizeUpload } from "@/modules/storage/normalize";
import { limitActor } from "@/lib/rate-limit";
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MESSAGE,
} from "@/modules/storage/validation";
export const runtime = "nodejs";
export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  let newKey: string | undefined;
  let temporaryKey: string | undefined;
  let privateFile = true;
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "upload-complete", 20);
    const { id } = await context.params;
    const intent = await db().uploadIntent.findFirst({
      where: { id, ownerId: user.id },
    });
    if (!intent) throw new DomainError("Archivo no encontrado.", 404);
    if (
      !["AVATAR", "COVER"].includes(intent.kind) &&
      (!user.provider ||
        (user.provider?.id ?? user.id) !== intent.providerId ||
        !user.roles.some((r) => r.role === "PROVIDER"))
    )
      throw new DomainError("No tienes acceso a este archivo.", 403);
    privateFile = intent.kind === "IDENTITY" || intent.kind === "PROFESSIONAL";
    if (intent.completedAt && intent.objectKey)
      return Response.json({
        id,
        url: privateFile ? undefined : publicImage(intent.objectKey),
      });
    if (intent.expiresAt.getTime() < Date.now())
      throw new DomainError(
        "La carga expiró. Selecciona de nuevo el archivo.",
        410,
      );
    if (intent.sizeBytes > MAX_UPLOAD_BYTES)
      throw new DomainError(MAX_UPLOAD_MESSAGE, 413);
    temporaryKey = intent.temporaryKey;
    const raw = await readPending(
      intent.temporaryKey,
      intent.mimeType,
      intent.sizeBytes,
    );
    const file = await normalizeUpload(raw, intent.mimeType);
    newKey = `${privateFile ? "verification" : intent.kind === "AVATAR" ? "avatars" : intent.kind === "COVER" ? "covers" : "tours"}/${user.provider?.id ?? user.id}/${crypto.randomUUID()}.${file.ext}`;
    await put(newKey, file.body, file.mime, privateFile);
    const objectKey = newKey;
    let oldAvatar: string | null = null;
    await db().$transaction(
      async (tx) => {
        const claimed = await tx.uploadIntent.updateMany({
          where: { id, completedAt: null },
          data: { completedAt: new Date(), objectKey },
        });
        if (claimed.count !== 1)
          throw new DomainError("Este archivo ya fue procesado.", 409);
        if (intent.kind === "COVER") {
          const current = await tx.user.findUniqueOrThrow({
            where: { id: user.id },
          });
          oldAvatar = current.coverKey;
          await tx.user.update({
            where: { id: user.id },
            data: { coverKey: objectKey, coverMode: "CUSTOM" },
          });
        } else if (intent.kind === "AVATAR") {
          const current = await tx.user.findUniqueOrThrow({
            where: { id: user.id },
          });
          oldAvatar = current.photoKey;
          await tx.user.update({
            where: { id: user.id },
            data: { photoKey: objectKey, image: null, avatarMode: "CUSTOM" },
          });
          if (user.provider)
            await tx.providerProfile.update({
              where: { id: user.provider.id },
              data: { photoKey: objectKey, photoUrl: "" },
            });
        } else if (privateFile) {
          const kind = intent.kind as "IDENTITY" | "PROFESSIONAL";
          const v = await tx.providerVerification.findUniqueOrThrow({
            where: {
              providerId_kind: {
                providerId: user.provider?.id ?? user.id,
                kind,
              },
            },
            include: { _count: { select: { documents: true } } },
          });
          if (v.status === "APPROVED" || v._count.documents >= 5)
            throw new DomainError(
              "No puedes añadir documentos a esta solicitud.",
            );
          await tx.verificationDocument.create({
            data: {
              verificationId: v.id,
              objectKey,
              mimeType: file.mime,
              sizeBytes: file.body.length,
              description: intent.description,
            },
          });
          await tx.providerVerification.update({
            where: { id: v.id },
            data: { status: "PENDING", reviewedAt: null, reviewedById: null },
          });
        }
      },
      { isolationLevel: "Serializable" },
    );
    newKey = undefined;
    await remove(temporaryKey, true).catch(() => {});
    temporaryKey = undefined;
    if (oldAvatar) await remove(oldAvatar, false).catch(() => {});
    return Response.json(
      { id, url: privateFile ? undefined : publicImage(objectKey) },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch (error) {
    if (newKey) await remove(newKey, privateFile).catch(() => {});
    if (temporaryKey) await remove(temporaryKey, true).catch(() => {});
    return failure(error);
  }
}
