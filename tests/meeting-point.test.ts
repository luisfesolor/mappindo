import { describe, expect, it } from "vitest";
import { tourDraftInput, tourInput } from "@/modules/tours/schema";
import { blankPlan, validatePlanStep } from "@/modules/tours/wizard";
import { hasLocation, placePatch } from "@/modules/maps/types";
const draft = { ...blankPlan, name: "Paseo por Medellín", city: "Medellín" };
const complete = {
  ...draft,
  description: "Un paseo",
  priceCop: 50000,
  includes: "Guía",
  excludes: "Transporte",
  cancellationPolicy: "Avisar antes",
  stops: [
    {
      ...blankPlan.stops[0],
      name: "Plaza Botero",
      latitude: 6.2525,
      longitude: -75.5686,
    },
  ],
};
describe("meeting point data", () => {
  it("new drafts have no invented location and accept both nulls", () => {
    expect(blankPlan.stops[0]).toMatchObject({
      latitude: null,
      longitude: null,
      address: "",
    });
    expect(tourDraftInput.parse(draft).stops[0].latitude).toBeNull();
  });
  it("defaults address safely for old input", () => {
    const { address: _, ...stop } = complete.stops[0];
    void _;
    expect(
      tourDraftInput.parse({ ...complete, stops: [stop] }).stops[0].address,
    ).toBe("");
  });
  it("cannot complete Recorrido or publish without a confirmed meeting point", () => {
    const data = {
      ...complete,
      stops: [{ ...complete.stops[0], latitude: null, longitude: null }],
    };
    expect(tourDraftInput.safeParse(data).success).toBe(true);
    expect(tourInput.safeParse(data).success).toBe(false);
    expect(validatePlanStep(data, 4)).toBe(
      "Confirma la ubicación del punto de encuentro.",
    );
    expect(validatePlanStep(complete, 4)).toBe("");
    expect(tourInput.safeParse(complete).success).toBe(true);
  });
  it.each([
    { latitude: 6, longitude: null },
    { latitude: null, longitude: -75 },
    { latitude: 91, longitude: -75 },
    { latitude: -91, longitude: -75 },
    { latitude: 6, longitude: 181 },
    { latitude: 6, longitude: -181 },
    { latitude: NaN, longitude: -75 },
    { latitude: 6, longitude: Infinity },
  ])("rejects partial or invalid coordinates %j", (point) => {
    const data = { ...complete, stops: [{ ...complete.stops[0], ...point }] };
    expect(tourDraftInput.safeParse(data).success).toBe(false);
    expect(tourInput.safeParse(data).success).toBe(false);
    expect(hasLocation(point)).toBe(false);
  });
  it("requires geography for additional stops while drafts remain nullable", () => {
    const data = {
      ...complete,
      stops: [...complete.stops, { ...blankPlan.stops[0], name: "Café local" }],
    };
    expect(tourInput.safeParse(data).success).toBe(false);
    expect(tourDraftInput.safeParse(data).success).toBe(true);
    expect(validatePlanStep(data, 4)).toBe(
      "Confirma la ubicación de la parada 2.",
    );
    expect(
      tourInput.safeParse({
        ...data,
        stops: [...complete.stops, blankPlan.stops[0]],
      }).success,
    ).toBe(false);
  });
  it("does not overwrite custom names when selecting a search result", () => {
    const place = {
      id: "poi",
      name: "Plaza Botero",
      address: "Medellín, Colombia",
      latitude: 6.2525,
      longitude: -75.5686,
    };
    expect(placePatch("Mi entrada favorita", place)).not.toHaveProperty("name");
    expect(placePatch("", place)).toMatchObject({
      name: place.name,
      address: place.address,
      latitude: place.latitude,
    });
    expect(placePatch("Punto de encuentro", place).name).toBe(place.name);
  });
});
