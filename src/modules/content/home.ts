import { z } from "zod";

export const homeDefaults = {
  eyebrow: "CON QUIEN CONOCE",
  heading: "Conoce la ciudad",
  headingAccent: "con alguien que sí la vive.",
  subtitle:
    "Encuentra planes creados por guías y anfitriones que conocen el lugar.",
  ctaLabel: "Explorar planes",
  ctaHref: "#planes",
  plansHeading: "Planes para conocer la ciudad",
  plansSubtitle: "Precios en pesos colombianos",
};
export type HomeCopy = typeof homeDefaults;
export const homeDestinations = [
  "#planes",
  "/",
  "/hosts",
  "/saved",
  "/provider/experiences/new",
] as const;
const text = (max: number) =>
  z
    .string()
    .trim()
    .min(1, "Completa este campo.")
    .max(max, `Máximo ${max} caracteres.`);
export const homeCopyInput = z
  .object({
    eyebrow: text(60),
    heading: text(100),
    headingAccent: z.string().trim().max(100),
    subtitle: text(240),
    ctaLabel: text(40),
    ctaHref: z.enum(homeDestinations),
    plansHeading: text(100),
    plansSubtitle: text(120),
  })
  .strict();
export const featuredInput = z
  .array(z.string().trim().min(1).max(128))
  .max(3)
  .refine((ids) => new Set(ids).size === ids.length, "No repitas un plan.");
export const homeMutationInput = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("copy"), copy: homeCopyInput }).strict(),
  z.object({ kind: z.literal("featured"), ids: featuredInput }).strict(),
]);
export function selectHomeFeatured<T>(manual: T[], automatic: T[]): T[] {
  return (manual.length ? manual : automatic).slice(0, 3);
}
