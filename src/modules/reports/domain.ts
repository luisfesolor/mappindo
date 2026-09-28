import { z } from "zod";

export const reportReasons = [
  ["INCORRECT_INFORMATION", "Información incorrecta"],
  ["INAPPROPRIATE", "Contenido o comportamiento inapropiado"],
  ["SAFETY", "Seguridad"],
  ["OTHER", "Otro"],
] as const;

export const reportInput = z.object({
  reason: z.enum(["INCORRECT_INFORMATION", "INAPPROPRIATE", "SAFETY", "OTHER"]),
  details: z.string().trim().min(10).max(2000),
}).strict();
