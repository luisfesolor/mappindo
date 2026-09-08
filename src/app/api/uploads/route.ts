import { limitActor } from "@/lib/rate-limit";
import sharp from "sharp";
import { z } from "zod";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { failure, mutationOrigin } from "@/lib/http";
import { DomainError } from "@/lib/errors";
import { put, remove } from "@/modules/storage/s3";
export const runtime = "nodejs";
async function limitedBody(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new DomainError("Selecciona un archivo.");
  const parts: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > 8 * 1024 * 1024) {
      await reader.cancel();
      throw new DomainError("El archivo debe pesar menos de 8 MB.", 413);
    }
    parts.push(value);
  }
  return Buffer.concat(parts);
}
export async function POST(request: Request) {
  let key: string | undefined;
  let privateFile = true;
  try {
    mutationOrigin(request);
    const user = await actor();
    await limitActor(user.id, "upload", 10);
    if (!user.provider) throw new DomainError("Completa tu perfil.", 403);
    const query = new URL(request.url).searchParams;
    const kind = z
      .enum(["IDENTITY", "PROFESSIONAL", "PHOTO"])
      .parse(query.get("kind"));
    privateFile = kind !== "PHOTO";
    const tourId = query.get("tourId");
    if (
      !privateFile &&
      (!tourId ||
        !(await db().tour.findFirst({
          where: { id: tourId, providerId: user.provider.id },
        })))
    )
      throw new DomainError("Experiencia no encontrada.", 404);
    if (kind === "PROFESSIONAL" && user.provider.type !== "PROFESSIONAL_GUIDE")
      throw new DomainError(
        "Este documento corresponde a perfiles profesionales.",
      );
    const raw = await limitedBody(request);
    let body: Buffer;
    let mime: string;
    let ext: string;
    const isPdf = raw.subarray(0, 5).toString() === "%PDF-";
    if (privateFile && isPdf) {
      body = raw;
      mime = "application/pdf";
      ext = "pdf";
    } else {
      try {
        body = await sharp(raw, { limitInputPixels: 25000000 })
          .rotate()
          .resize({
            width: 2000,
            height: 2000,
            fit: "inside",
            withoutEnlargement: true,
          })
          .webp({ quality: 85 })
          .toBuffer();
        mime = "image/webp";
        ext = "webp";
      } catch {
        throw new DomainError(
          "Sube una imagen válida o un PDF para verificación.",
        );
      }
    }
    key = `${privateFile ? "verification" : "tours"}/${user.provider.id}/${crypto.randomUUID()}.${ext}`;
    await put(key, body, mime, privateFile);
    const objectKey = key;
    const result = await db().$transaction(
      async (tx) => {
        if (privateFile) {
          const verification = await tx.providerVerification.findUniqueOrThrow({
            where: {
              providerId_kind: {
                providerId: user.provider!.id,
                kind: kind as "IDENTITY" | "PROFESSIONAL",
              },
            },
          });
          if (verification.status === "APPROVED")
            throw new DomainError("Esta verificación ya fue aprobada.");
          if (
            (await tx.verificationDocument.count({
              where: { verificationId: verification.id },
            })) >= 5
          )
            throw new DomainError(
              "Ya tienes cinco documentos. Contacta al administrador.",
            );
          await tx.providerVerification.update({
            where: { id: verification.id },
            data: { status: "PENDING", reviewedAt: null, reviewedById: null },
          });
          return tx.verificationDocument.create({
            data: {
              verificationId: verification.id,
              objectKey,
              mimeType: mime,
              sizeBytes: body.length,
            },
          });
        }
        const count = await tx.tourImage.count({ where: { tourId: tourId! } });
        if (count >= 10)
          throw new DomainError("Puedes subir hasta diez fotos.");
        return tx.tourImage.create({
          data: {
            tourId: tourId!,
            objectKey,
            alt: z.string().trim().min(3).max(200).parse(query.get("alt")),
            position: count,
          },
        });
      },
      { isolationLevel: "Serializable" },
    );
    key = undefined;
    return Response.json({ id: result.id }, { status: 201 });
  } catch (error) {
    if (key) await remove(key, privateFile).catch(() => {});
    return failure(error);
  }
}
