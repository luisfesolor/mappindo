import { describe, it, expect } from "vitest";
import { existsSync } from "node:fs";
import { hasUploadedProfilePhoto } from "@/modules/auth/profile-photo";
import { coverIds, presetCover } from "@/modules/auth/covers";
import {
  blankPlan,
  validatePlanStep,
  groupRange,
  initialPlanDraft,
} from "@/modules/tours/wizard";
import { tourDraftInput, tourInput } from "@/modules/tours/schema";
describe("guided plan editor", () => {
  it("submits the visible default city without touching the select", () => {
    const data = { ...initialPlanDraft(), name: "Café por el barrio" };
    expect(data.city).toBe("Bogotá");
    expect(validatePlanStep(data, 0)).toBe("");
    expect(tourDraftInput.parse(data).city).toBe("Bogotá");
    expect(initialPlanDraft({ ...data, city: " " }).city).toBe("Bogotá");
    expect(initialPlanDraft({ ...data, city: "Medellín" }).city).toBe(
      "Medellín",
    );
  });
  it("counts only an uploaded profile photo", () => {
    const presetOnly = {
      photoKey: null,
      avatarPresetId: "avatar_01",
      avatarMode: "PRESET",
      image: "/avatars/avatar_01.webp",
    };
    expect(hasUploadedProfilePhoto(presetOnly)).toBe(false);
    expect(hasUploadedProfilePhoto({ avatarMode: "CUSTOM", photoKey: "avatars/uploaded.webp" })).toBe(
      true,
    );
    expect(hasUploadedProfilePhoto({ ...presetOnly, photoKey: "avatars/uploaded.webp" })).toBe(false);
    expect(hasUploadedProfilePhoto({ ...presetOnly, avatarMode: "CUSTOM" })).toBe(false);
  });
  it("keeps preset IDs pointing to the five supplied replacement files", () => {
    for (const id of coverIds)
      expect(existsSync("public" + presetCover(id))).toBe(true);
  });
  it("saves incomplete drafts but cannot publish them", () => {
    const draft = { ...blankPlan, name: "Un plan de prueba" };
    expect(tourDraftInput.safeParse(draft).success).toBe(true);
    expect(tourInput.safeParse(draft).success).toBe(false);
    expect(
      tourDraftInput.safeParse({ ...draft, providerId: "another" }).success,
    ).toBe(false);
  });
  it("validates only fields on the active step", () => {
    const draft = { ...blankPlan, name: "Café por el centro" };
    expect(validatePlanStep(draft, 0)).toBe("");
    expect(validatePlanStep(draft, 1)).toContain("qué van a hacer");
    expect(validatePlanStep({ ...draft, description: "Café." }, 1)).toBe("");
    expect(validatePlanStep(draft, 2)).toContain("precio");
    expect(validatePlanStep(draft, 4)).toContain("parada");
  });
  it("keeps both ranges ordered and within limits for keyboard and pointer values", () => {
    expect(groupRange(2, 8, "min", 10)).toEqual({
      minGuests: 10,
      maxGuests: 10,
    });
    expect(groupRange(2, 8, "max", 1)).toEqual({ minGuests: 1, maxGuests: 1 });
    expect(groupRange(2, 8, "max", 99).maxGuests).toBe(50);
    expect(groupRange(2, 8, "min", -1).minGuests).toBe(1);
  });
});
