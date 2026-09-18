import { afterEach, expect, it, vi } from "vitest";
import {
  readResumeStep,
  storeResumeStep,
  clearResumeStep,
  validResumeStep,
  resolvePlanStep,
} from "@/modules/tours/resume-step";
import { blankPlan, canNavigatePlanStep } from "@/modules/tours/wizard";
afterEach(() => vi.unstubAllGlobals());
it("validates the six stages strictly", () => {
  for (const value of [null, "", "0", "7", "-1", "NaN", "1.5", "1e0"])
    expect(validResumeStep(value)).toBeUndefined();
  expect(validResumeStep("1")).toBe(0);
  expect(validResumeStep("6")).toBe(5);
});
it("remembers each draft independently and clears published drafts", () => {
  const values = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    setItem: (k: string, v: string) => values.set(k, v),
    getItem: (k: string) => values.get(k) ?? null,
    removeItem: (k: string) => values.delete(k),
  });
  storeResumeStep("one", 4);
  storeResumeStep("two", 2);
  expect(values.get("mappindo:tour-step:one")).toBe("5");
  storeResumeStep("one", 99);
  expect(readResumeStep("one")).toBe(4);
  expect(readResumeStep("two")).toBe(2);
  clearResumeStep("one");
  expect(readResumeStep("one")).toBeUndefined();
});
it("prioritizes explicit step, then saved step, then publication/completeness", () => {
  expect(resolvePlanStep(1, 4, "PUBLISHED", blankPlan)).toBe(1);
  expect(resolvePlanStep(undefined, 4, "PUBLISHED", blankPlan)).toBe(4);
  expect(resolvePlanStep(99, undefined, "PUBLISHED", blankPlan)).toBe(5);
  expect(resolvePlanStep(undefined, undefined, "DRAFT", blankPlan)).toBe(0);
  expect(
    resolvePlanStep(undefined, undefined, "DRAFT", {
      ...blankPlan,
      name: "Un plan de prueba",
    }),
  ).toBe(1);
  const complete = {
    ...blankPlan,
    name: "Un plan completo",
    description: "Recorrido completo",
    priceCop: 10000,
    includes: "Guía",
    excludes: "Comida",
    cancellationPolicy: "Avisar antes",
    stops: [
      { ...blankPlan.stops[0], name: "Plaza", latitude: 4.6, longitude: -74.1 },
    ],
  };
  expect(resolvePlanStep(undefined, undefined, "DRAFT", complete)).toBe(5);
});
it("allows inspection of every published stage without changing draft validation", () => {
  for (let i = 0; i < 6; i++)
    expect(canNavigatePlanStep(i, 0, blankPlan, "PUBLISHED")).toBe(true);
  expect(canNavigatePlanStep(6, 0, blankPlan, "PUBLISHED")).toBe(false);
  expect(canNavigatePlanStep(5, 0, blankPlan, "DRAFT")).toBe(false);
});
it("does not block the creator when storage is unavailable", () => {
  vi.stubGlobal("localStorage", {
    getItem: () => {
      throw Error();
    },
    setItem: () => {
      throw Error();
    },
    removeItem: () => {
      throw Error();
    },
  });
  expect(readResumeStep("one")).toBeUndefined();
  expect(() => storeResumeStep("one", 2)).not.toThrow();
  expect(() => clearResumeStep("one")).not.toThrow();
});
