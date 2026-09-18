import { planStepError } from "./wizard";
import type { TourDraft } from "./schema";
// URLs/storage use 1–6; the wizard uses zero-based indices.
export function validResumeStep(value: string | null): number | undefined {
  if (value === null || !/^[1-6]$/.test(value)) return undefined;
  return Number(value) - 1;
}
export function resolvePlanStep(
  explicit: number | undefined,
  persisted: number | undefined,
  status: string,
  data: TourDraft,
) {
  for (const step of [explicit, persisted]) {
    if (step !== undefined && Number.isInteger(step) && step >= 0 && step <= 5)
      return step;
  }
  if (status === "PUBLISHED") return 5;
  const firstIncomplete = [0, 1, 2, 3, 4].find(
    (step) => !!planStepError(data, step),
  );
  return firstIncomplete ?? 5;
}
export function storeResumeStep(id: string, step: number) {
  if (!Number.isInteger(step) || step < 0 || step > 5) return;
  try {
    localStorage.setItem(`mappindo:tour-step:${id}`, String(step + 1));
  } catch {
    /* Storage may be unavailable in private browsing. */
  }
}
export function readResumeStep(id: string) {
  try {
    const current = validResumeStep(
      localStorage.getItem(`mappindo:tour-step:${id}`),
    );
    if (current !== undefined) return current;
    const legacy = localStorage.getItem(`mappindo:plan-step:${id}`);
    return legacy !== null && /^[0-5]$/.test(legacy)
      ? Number(legacy)
      : undefined;
  } catch {
    return undefined;
  }
}
export function clearResumeStep(id: string) {
  try {
    localStorage.removeItem(`mappindo:plan-step:${id}`);
    localStorage.removeItem(`mappindo:tour-step:${id}`);
  } catch {
    /* Best effort. */
  }
}
