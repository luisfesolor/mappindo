import { tourInput, type TourDraft } from "./schema";
import { cityOptions } from "./cities";
export { cityOptions } from "./cities";
export const planSteps = [
  "Nombre y lugar",
  "Cuenta la experiencia",
  "Grupo y precio",
  "Qué incluye",
  "Tu recorrido",
  "Revisa y publica",
] as const;
export const stepFields = [
  ["name", "city", "categoryId", "area"],
  ["durationMinutes", "description", "languages"],
  ["minGuests", "maxGuests", "priceCop"],
  ["includes", "excludes", "recommendations", "cancellationPolicy"],
  ["stops"],
] as const;
const labels: Record<string, string> = {
  name: "Escribe un nombre de entre 8 y 120 caracteres.",
  city: "Elige la ciudad del plan.",
  area: "La zona admite hasta 100 caracteres.",
  durationMinutes: "Elige una duración de 15 a 1.440 minutos.",
  description: "Cuéntales qué van a hacer.",
  languages: "Selecciona al menos un idioma.",
  minGuests: "Revisa el mínimo de personas.",
  maxGuests: "El máximo debe ser igual o mayor al mínimo.",
  priceCop: "El precio debe estar entre $1.000 y $10.000.000 COP.",
  includes: "Indica qué está incluido.",
  excludes: "Indica qué no está incluido.",
  cancellationPolicy: "Explica cómo se puede cancelar.",
  stops: "Pon nombre a cada parada y revisa su duración y ubicación.",
};
export function planStepError(data: TourDraft, step: number) {
  const { removeCover: _, ...candidate } = data;
  void _;
  const result = tourInput.safeParse(candidate);
  if (result.success) return null;
  const fields: readonly string[] = stepFields[step] ?? [];
  const issue = result.error.issues.find(
    (i) => step === 5 || fields.includes(String(i.path[0])),
  );
  return issue
    ? {
        field: String(issue.path[0]),
        message:
          issue.path[0] === "stops" &&
          (issue.path[2] === "latitude" || issue.path[2] === "longitude")
            ? issue.path[1] === 0
              ? "Confirma la ubicación del punto de encuentro."
              : `Confirma la ubicación de la parada ${Number(issue.path[1]) + 1}.`
            : (labels[String(issue.path[0])] ??
              "Revisa los datos de este paso."),
      }
    : null;
}
export function validatePlanStep(data: TourDraft, step: number) {
  return planStepError(data, step)?.message ?? "";
}
export function groupRange(
  min: number,
  max: number,
  changed: "min" | "max",
  value: number,
) {
  const n = Math.max(1, Math.min(50, Math.round(value)));
  return changed === "min"
    ? { minGuests: n, maxGuests: Math.max(n, max) }
    : { minGuests: Math.min(min, n), maxGuests: n };
}
export function savedPlanSteps(saved?: TourDraft) {
  return planSteps.map(
    (_, step) => step < 5 && !!saved && !validatePlanStep(saved, step),
  );
}
export function canReturnToStep(
  target: number,
  current: number,
  completed: boolean[],
  unsaved: boolean,
) {
  return target >= 0 && target < current && !!completed[target] && !unsaved;
}
export const blankPlan: TourDraft = {
  name: "",
  city: "Bogotá",
  area: "",
  categoryId: "culture",
  description: "",
  durationMinutes: 60,
  priceCop: 0,
  minGuests: 1,
  maxGuests: 6,
  languages: ["es"],
  includes: "",
  excludes: "",
  recommendations: "",
  cancellationPolicy: "",
  stops: [
    {
      name: "",
      description: "",
      durationMinutes: 15,
      address: "",
      latitude: null,
      longitude: null,
    },
  ],
};
export function initialPlanDraft(initial?: TourDraft): TourDraft {
  return {
    ...blankPlan,
    ...initial,
    city: initial?.city.trim() || cityOptions[0],
  };
}

/** Navigation reuses the same field rules as Continue; it never publishes or saves. */
export function canNavigatePlanStep(
  target: number,
  current: number,
  data: TourDraft,
  status = "DRAFT",
) {
  if (!Number.isInteger(target) || target < 0 || target >= planSteps.length)
    return false;
  return (
    status === "PUBLISHED" ||
    target <= current ||
    planSteps.slice(0, target).every((_, i) => !planStepError(data, i))
  );
}
