import { randomUUID } from "node:crypto";
import sharp from "sharp";
import { z } from "zod";
import { admin } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { failure, mutationOrigin } from "@/lib/http";
import { normalizeUpload } from "@/modules/storage/normalize";
import { MAX_UPLOAD_BYTES, imageTypes } from "@/modules/storage/validation";
import { put, remove, publicImage } from "@/modules/storage/s3";
import { placements, validCreativeSize } from "@/modules/sponsorships/schema";
export async function POST(request: Request) {
  try {
    mutationOrigin(request);
    const actor = await admin();
    if (!request.headers.get("content-type")?.startsWith("multipart/form-data"))
      throw new DomainError("Selecciona una imagen.", 415);
    const reader = request.body?.getReader();
    if (!reader) throw new DomainError("Falta el archivo.");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        size += value.length;
        if (size > MAX_UPLOAD_BYTES + 65536)
          throw new DomainError("El archivo supera 4 MB.", 413);
        chunks.push(value);
      }
    } finally {
      await reader.cancel();
    }
    const form = await new Response(Buffer.concat(chunks), {
      headers: { "Content-Type": request.headers.get("content-type")! },
    }).formData();
    const purpose = z.enum(["LOGO", ...placements]).parse(form.get("purpose"));
    const altText = z
      .string()
      .trim()
      .min(1)
      .max(180)
      .parse(form.get("altText"));
    const file = form.get("file");
    if (
      !(file instanceof File) ||
      !imageTypes.includes(file.type as (typeof imageTypes)[number])
    )
      throw new DomainError("Usa una imagen JPG, PNG o WebP.");
    const normalized = await normalizeUpload(
      Buffer.from(await file.arrayBuffer()),
      file.type,
    );
    const meta = await sharp(normalized.body).metadata();
    if (
      !meta.width ||
      !meta.height ||
      !validCreativeSize(purpose, meta.width, meta.height)
    )
      throw new DomainError(
        "Dimensiones inadecuadas. Usa logo ≥80 × 24, lateral 160 × 600 (recomendado 320 × 1200), o móvil 320 × 100 (recomendado 640 × 200), según la ubicación.",
      );
    const key = `sponsorships/${randomUUID()}.webp`;
    const url = publicImage(key);
    if (!url)
      throw new DomainError(
        "El almacenamiento público no está configurado.",
        503,
      );
    await put(key, normalized.body, normalized.mime, false);
    try {
      const asset = await db().$transaction(async (tx) => {
        const row = await tx.sponsorshipAsset.create({
          data: {
            objectKey: key,
            purpose,
            width: meta.width!,
            height: meta.height!,
            createdById: actor.id,
          },
        });
        await tx.adminAction.create({
          data: {
            actorId: actor.id,
            action: "SPONSORSHIP_ASSET_UPLOADED",
            targetId: row.id,
            note: altText,
          },
        });
        return row;
      });
      return Response.json({ id: asset.id, url });
    } catch (error) {
      await remove(key, false).catch(() => {});
      throw error;
    }
  } catch (error) {
    return failure(error);
  }
}
