import { z } from "zod";
export const REVIEW_MIN = 10;
export const REVIEW_MAX = 2000;
export const reviewInput = z
  .object({
    rating: z.number().int().min(1).max(5),
    body: z
      .string()
      .trim()
      .min(REVIEW_MIN)
      .max(REVIEW_MAX)
      .refine(
        (value) => /\p{L}/u.test(value),
        "Escribe tu opinión con palabras.",
      ),
  })
  .strict();
export function canReview(b: {
  status: string;
  completedAt: Date | string | null;
  review?: unknown;
}) {
  return b.status === "COMPLETED" && Boolean(b.completedAt) && !b.review;
}
export function reputationLabel(
  average: number | null,
  count: number,
  verified = false,
) {
  if (!count || average === null) return null;
  return `${average.toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 1 })} · ${count} ${count === 1 ? "reseña" : "reseñas"}${verified ? (count === 1 ? " verificada" : " verificadas") : ""}`;
}
