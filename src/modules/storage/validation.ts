import { z } from "zod";
export const MAX_UPLOAD_BYTES = 4 * 1024 * 1024;
export const MAX_UPLOAD_MESSAGE = "La imagen debe pesar como máximo 4 MB.";
export const imageTypes = ["image/jpeg", "image/png", "image/webp"] as const;
export const uploadInput = z
  .object({
    kind: z.enum(["AVATAR", "COVER", "PHOTO", "IDENTITY", "PROFESSIONAL"]),
    tourId: z.string().max(100).optional(),
    name: z.string().min(1).max(180),
    mimeType: z.enum([...imageTypes, "application/pdf"]),
    sizeBytes: z
      .number()
      .int()
      .positive()
      .max(MAX_UPLOAD_BYTES, MAX_UPLOAD_MESSAGE),
    description: z.string().trim().max(200),
  })
  .strict()
  .superRefine((v, ctx) => {
    const minimum = v.kind === "IDENTITY" || v.kind === "PROFESSIONAL" ? 2 : 3;
    if (v.description.length < minimum) ctx.addIssue({ code: "custom", message: `Describe el archivo con al menos ${minimum} caracteres.`, path: ["description"] });
    const extensions: Record<string, string[]> = {
      "image/jpeg": ["jpg", "jpeg"],
      "image/png": ["png"],
      "image/webp": ["webp"],
      "application/pdf": ["pdf"],
    };
    const ext = v.name.split(".").at(-1)?.toLowerCase() ?? "";
    if (!extensions[v.mimeType].includes(ext) || /[\\/]/.test(v.name))
      ctx.addIssue({
        code: "custom",
        message: "La extensión no coincide con el formato.",
        path: ["name"],
      });
    if (
      ["AVATAR", "COVER", "PHOTO"].includes(v.kind) &&
      v.mimeType === "application/pdf"
    )
      ctx.addIssue({
        code: "custom",
        message: "Selecciona JPG, PNG o WebP.",
        path: ["mimeType"],
      });
  });
