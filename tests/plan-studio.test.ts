import { describe, expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { PlanLivePreview } from "@/components/plan-live-preview";
import {
  blankPlan,
  savedPlanSteps,
  canReturnToStep,
} from "@/modules/tours/wizard";
describe("plan studio", () => {
  it("marks only validated saved steps, never inferred from current position", () => {
    expect(savedPlanSteps()).toEqual([
      false,
      false,
      false,
      false,
      false,
      false,
    ]);
    const saved = { ...blankPlan, name: "Café por el centro" };
    expect(savedPlanSteps(saved)).toEqual([
      true,
      false,
      false,
      false,
      false,
      false,
    ]);
  });
  it("allows revisiting previous saved steps but blocks future and unsaved navigation", () => {
    const completed = [true, true, false, false, false, false];
    expect(canReturnToStep(0, 2, completed, false)).toBe(true);
    expect(canReturnToStep(1, 2, completed, true)).toBe(false);
    expect(canReturnToStep(3, 2, completed, false)).toBe(false);
    expect(canReturnToStep(2, 2, completed, false)).toBe(false);
  });
  it("renders empty states without invented price or completion", () => {
    const html = renderToStaticMarkup(
      createElement(PlanLivePreview, { data: blankPlan, cover: "" }),
    );
    expect(html).toContain("Precio por definir");
    expect(html).toContain("Portada pendiente");
    expect(html).toContain("0 de 6 pasos listos");
  });
  it("previews current title, COP, language, creator and ordered stops", () => {
    const data = {
      ...blankPlan,
      name: "Café en mi ciudad",
      priceCop: 85000,
      stops: [
        { ...blankPlan.stops[0], name: "Primera plaza" },
        { ...blankPlan.stops[0], name: "Café local" },
      ],
    };
    const html = renderToStaticMarkup(
      createElement(PlanLivePreview, {
        data,
        cover: "/demo/cafe.webp",
        creator: "Ana",
        showRoute: true,
      }),
    );
    expect(html).toContain("Café en mi ciudad");
    expect(html).toContain("85.000");
    expect(html).toContain("COP");
    expect(html).toContain("Ana");
    expect(html).toContain("Español");
    expect(html.indexOf("Primera plaza")).toBeLessThan(
      html.indexOf("Café local"),
    );
  });
});
import { planStepError } from "@/modules/tours/wizard";
it("links existing validation failures to the field without changing the rules", () => {
  expect(planStepError(blankPlan, 0)?.field).toBe("name");
  expect(planStepError({ ...blankPlan, name: "Nombre válido" }, 2)?.field).toBe(
    "priceCop",
  );
});

import { canNavigatePlanStep } from "@/modules/tours/wizard";
it("allows step and phase navigation only through validated preceding steps", () => {
  expect(canNavigatePlanStep(1, 0, blankPlan)).toBe(false);
  const identity = { ...blankPlan, name: "Nombre del plan" };
  expect(canNavigatePlanStep(1, 0, identity)).toBe(true);
  expect(canNavigatePlanStep(2, 0, identity)).toBe(false);
  expect(canNavigatePlanStep(4, 0, identity)).toBe(false);
  expect(canNavigatePlanStep(5, 0, identity)).toBe(false);
  expect(canNavigatePlanStep(0, 4, blankPlan)).toBe(true);
  expect(canNavigatePlanStep(-1, 4, identity)).toBe(false);
  expect(canNavigatePlanStep(6, 4, identity)).toBe(false);
});

it("uses a decorative forward icon and keeps preview navigation disabled while busy", () => {
  const html = renderToStaticMarkup(
    createElement(PlanLivePreview, {
      data: blankPlan,
      cover: "",
      onNext: () => {},
      disabled: true,
    }),
  );
  expect(html).toContain("Siguiente: Nombre y lugar");
  expect(html).toContain('disabled=""');
  expect(html).toContain("lucide-arrow-right");
  expect(html).toContain('aria-hidden="true"');
  expect(html).not.toContain("→");
});
