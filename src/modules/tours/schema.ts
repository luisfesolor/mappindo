import { z } from "zod";
import { languages } from "@/modules/providers/schema";
import { categoryIds } from "./categories";
export const stopInput = z
  .object({
    name: z.string().trim().min(2).max(100),
    description: z.string().trim().max(1000),
    durationMinutes: z.number().int().min(0).max(1440),
    address: z.string().trim().max(500).default(""),
    latitude: z.number().min(-90).max(90).nullable(),
    longitude: z.number().min(-180).max(180).nullable(),
  })
  .strict()
  .refine((s) => (s.latitude === null) === (s.longitude === null), {
    path: ["latitude"],
    message: "Completa ambas coordenadas o quita la ubicación.",
  });
const tourBase = z
  .object({
    name: z.string().trim().min(8).max(120),
    city: z.string().trim().min(2).max(100),
    area: z.string().trim().max(100).default(""),
    coverUploadId: z.string().max(100).optional(),
    categoryId: z.enum(categoryIds),
    description: z.string().trim().min(1).max(10000),
    durationMinutes: z.number().int().min(15).max(1440),
    priceCop: z.number().int().min(1000).max(10000000),
    minGuests: z.number().int().min(1).max(50),
    maxGuests: z.number().int().min(1).max(50),
    languages: z.array(z.enum(languages)).min(1).max(6),
    includes: z.string().trim().min(1).max(2000),
    excludes: z.string().trim().min(1).max(2000),
    recommendations: z.string().trim().max(2000),
    cancellationPolicy: z.string().trim().min(1).max(3000),
    stops: z.array(stopInput).min(1).max(30),
  })
  .strict()
  .refine((v) => v.maxGuests >= v.minGuests, {
    path: ["maxGuests"],
    message: "El máximo debe ser mayor o igual al mínimo.",
  });
export type TourInput = z.infer<typeof tourInput>;
export type StopInput = z.infer<typeof stopInput>;
export const tourInput = tourBase.superRefine((v, ctx) => {
  v.stops.forEach((stop, i) => {
    if (stop.latitude == null || stop.longitude == null)
      ctx.addIssue({
        code: "custom",
        path: ["stops", i, "latitude"],
        message:
          i === 0
            ? "Confirma la ubicación del punto de encuentro."
            : `Confirma la ubicación de la parada ${i + 1}.`,
      });
  });
});
export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
export const tourDraftInput = tourBase.safeExtend({
  description: z.string().trim().max(10000),
  priceCop: z.number().int().min(0).max(10000000),
  includes: z.string().trim().max(2000),
  excludes: z.string().trim().max(2000),
  cancellationPolicy: z.string().trim().max(3000),
  stops: z
    .array(stopInput.safeExtend({ name: z.string().trim().max(100) }))
    .max(30),
  removeCover: z.boolean().optional(),
});
export type TourDraft = z.infer<typeof tourDraftInput>;
