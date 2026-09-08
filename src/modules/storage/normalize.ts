import sharp from "sharp";
import { DomainError } from "@/lib/errors";
export async function normalizeUpload(raw: Buffer, mime: string) {
  if (mime === "application/pdf") {
    if (
      raw.subarray(0, 5).toString() !== "%PDF-" ||
      !raw.subarray(-1024).includes(Buffer.from("%%EOF"))
    )
      throw new DomainError("El archivo no es un PDF válido.");
    return { body: raw, mime, ext: "pdf" };
  }
  const expected: Record<string, string> = {
    "image/jpeg": "jpeg",
    "image/png": "png",
    "image/webp": "webp",
  };
  try {
    const input = sharp(raw, { limitInputPixels: 25000000, animated: false });
    const meta = await input.metadata();
    if (meta.format !== expected[mime] || (meta.pages ?? 1) > 1)
      throw Error("Invalid image");
    const body = await input
      .rotate()
      .resize({
        width: 2000,
        height: 2000,
        fit: "inside",
        withoutEnlargement: true,
      })
      .webp({ quality: 85 })
      .toBuffer();
    return { body, mime: "image/webp", ext: "webp" };
  } catch {
    throw new DomainError(
      "Selecciona una imagen JPG, PNG o WebP válida, sin animación.",
    );
  }
}
