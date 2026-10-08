import { expect, it, vi } from "vitest";
import { cityDisplayName, suggestCities } from "@/modules/tours/cities";
vi.mock("server-only", () => ({}));
const findMany = vi.hoisted(() => vi.fn());
vi.mock("@/lib/db", () => ({ db: () => ({ tour: { findMany } }) }));
import { availableCities } from "@/modules/tours/discovery";
it("ranks real cities exact, prefix then contains ignoring case and accents", () => {
  expect(
    suggestCities(["Villa Bogotá", "Bogotá Norte", "Bogotá"], "BOGOTA"),
  ).toEqual(["Bogotá", "Bogotá Norte", "Villa Bogotá"]);
  expect(suggestCities(["Bogotá"], "Bo")).toEqual(["Bogotá"]);
  expect(suggestCities(["Bogotá"], "B")).toEqual([]);
  expect(suggestCities(["Bogotá"], "Lima")).toEqual([]);
  expect(suggestCities(["Bogotá", "BOGOTA"], "bo")).toHaveLength(1);
});
it("loads cities only from published plans with active creators", async () => {
  findMany.mockResolvedValue([{ city: "Bogotá" }]);
  expect(await availableCities()).toEqual(["Bogotá"]);
  expect(findMany).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { status: "PUBLISHED", moderationBlockedAt: null, provider: { user: { suspendedAt: null } } },
      select: { city: true },
      distinct: ["city"],
    }),
  );
});

import { cityOptions } from "@/modules/tours/wizard";
it("suggests catalog cities independently of published plans and canonicalizes display only",()=>{
 expect(suggestCities(cityOptions,"Me")).toContain("Medellín");
 expect(suggestCities(cityOptions,"Car")).toEqual(["Cartagena"]);
 expect(suggestCities(cityOptions,"Ca")).toEqual(["Cali","Cartagena"]);
 expect(cityDisplayName(cityOptions,"medellin")).toBe("Medellín");
 expect(cityDisplayName(cityOptions,"lima")).toBe("Lima");
});
