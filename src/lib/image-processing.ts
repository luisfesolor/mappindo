import { MAX_UPLOAD_BYTES } from "@/modules/storage/validation";
export const sourceImageTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;
export const MAX_SOURCE_IMAGE_BYTES = 8 * 1024 * 1024;
export const SOURCE_IMAGE_MESSAGE =
  "La imagen supera 8 MB. Elige una imagen más pequeña.";
export type Crop = { zoom: number; x: number; y: number };
export function cropRectangle(
  width: number,
  height: number,
  ratio: number,
  crop: Crop,
) {
  if (
    ![width, height, ratio, crop.zoom, crop.x, crop.y].every(Number.isFinite) ||
    width <= 0 ||
    height <= 0 ||
    ratio <= 0
  )
    throw Error("No pudimos leer las dimensiones de la imagen.");
  const zoom = Math.max(1, Math.min(3, crop.zoom));
  const w = Math.min(width, height * ratio) / zoom;
  const h = w / ratio;
  return {
    x: (width - w) * Math.max(0, Math.min(1, crop.x)),
    y: (height - h) * Math.max(0, Math.min(1, crop.y)),
    width: w,
    height: h,
  };
}
export async function prepareImage(
  image: HTMLImageElement,
  ratio: number,
  crop: Crop,
  maxWidth: number,
): Promise<File> {
  const rect = cropRectangle(
    image.naturalWidth,
    image.naturalHeight,
    ratio,
    crop,
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(Math.min(maxWidth, rect.width)));
  canvas.height = Math.max(1, Math.round(canvas.width / ratio));
  const context = canvas.getContext("2d");
  if (!context) throw Error("Tu navegador no pudo preparar la imagen.");
  context.drawImage(
    image,
    rect.x,
    rect.y,
    rect.width,
    rect.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  // Re-encoding canvas pixels discards the source file's EXIF/GPS metadata.
  const extensions: Record<string, string> = {
    "image/webp": "webp",
    "image/jpeg": "jpg",
    "image/png": "png",
  };
  let oversized = false;
  for (const mime of ["image/webp", "image/jpeg", "image/png"]) {
    if (mime === "image/jpeg") {
      // JPEG has no alpha channel: composite on white, never accidental black.
      context.globalCompositeOperation = "destination-over";
      context.fillStyle = "#fff";
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.globalCompositeOperation = "source-over";
    }
    for (const quality of mime === "image/png"
      ? [1]
      : [0.86, 0.76, 0.64, 0.5]) {
      let blob: Blob | null = null;
      try {
        blob = await new Promise<Blob | null>((resolve) =>
          canvas.toBlob(resolve, mime, quality),
        );
      } catch {
        /* Try the next supported encoder. */
      }
      const extension = blob && extensions[blob.type];
      if (!blob || !extension || blob.size === 0) break;
      if (blob.size <= MAX_UPLOAD_BYTES)
        return new File([blob], `imagen.${extension}`, { type: blob.type });
      oversized = true;
      // Browsers may return PNG when the requested encoder is unavailable.
      // Retrying quality cannot compress that lossless fallback.
      if (blob.type !== mime || mime === "image/png") break;
    }
  }
  throw Error(
    oversized
      ? "La imagen preparada supera 4 MB. Prueba otra imagen o un recorte más pequeño."
      : "No pudimos preparar la imagen. Intenta de nuevo o elige otro archivo JPG o PNG.",
  );
}
