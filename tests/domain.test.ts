import { describe, it, expect } from "vitest";
import { quote } from "@/modules/payments/domain";
import { assertPublishable } from "@/modules/tours/policy";
import { tourInput, slugify } from "@/modules/tours/schema";
describe("COP and commission", () => {
  it("keeps 200000 = 30000 + 170000", () =>
    expect(quote(200000, 1, 1500)).toMatchObject({
      totalCop: 200000,
      commissionCop: 30000,
      providerAmountCop: 170000,
    }));
  it("conserves every peso after rounding", () => {
    for (const price of [1001, 9999, 214745])
      for (const rate of [0, 1250, 1500, 10000]) {
        const q = quote(price, 3, rate);
        expect(q.commissionCop + q.providerAmountCop).toBe(q.totalCop);
      }
  });
  it.each([
    [1.5, 1, 1500],
    [1000, 0, 1500],
    [1000, 1, -1],
    [1000, 1, 10001],
    [Number.MAX_SAFE_INTEGER, 50, 0],
  ])("rejects invalid money %j", (a, b, c) =>
    expect(() => quote(a, b, c)).toThrow(),
  );
});
describe("publication", () => {
  it("does not equate identity with professional qualification", () =>
    expect(() =>
      assertPublishable(
        {
          type: "PROFESSIONAL_GUIDE",
          verifications: [{ kind: "IDENTITY", status: "APPROVED" }],
        },
        1,
      ),
    ).toThrow("acreditación"));
  it("allows a verified local host with a photo", () =>
    expect(() =>
      assertPublishable(
        {
          type: "LOCAL_HOST",
          verifications: [{ kind: "IDENTITY", status: "APPROVED" }],
        },
        1,
      ),
    ).not.toThrow());
  it("requires identity and photos", () => {
    expect(() =>
      assertPublishable({ type: "LOCAL_HOST", verifications: [] }, 1),
    ).toThrow("identidad");
    expect(() =>
      assertPublishable(
        {
          type: "LOCAL_HOST",
          verifications: [{ kind: "IDENTITY", status: "APPROVED" }],
        },
        0,
      ),
    ).toThrow("fotografía");
  });
});
describe("tour input boundaries", () => {
  const valid = {
    name: "Recorrido por el centro",
    city: "Bogotá",
    categoryId: "culture",
    description:
      "Una descripción completa de la experiencia y de las historias del barrio, sus habitantes y sus espacios.",
    durationMinutes: 120,
    priceCop: 200000,
    minGuests: 1,
    maxGuests: 8,
    languages: ["es"],
    includes: "Guía",
    excludes: "Transporte",
    recommendations: "Agua",
    cancellationPolicy:
      "Cancelación según condiciones informadas antes de reservar.",
    stops: [
      {
        name: "Encuentro",
        description: "Plaza",
        durationMinutes: 15,
        latitude: 4.7,
        longitude: -74.1,
      },
    ],
  };
  it("accepts a complete tour", () =>
    expect(tourInput.safeParse(valid).success).toBe(true));
  it("rejects role injection and impossible coordinates", () => {
    expect(tourInput.safeParse({ ...valid, providerId: "other" }).success).toBe(
      false,
    );
    expect(
      tourInput.safeParse({
        ...valid,
        stops: [{ ...valid.stops[0], latitude: 91 }],
      }).success,
    ).toBe(false);
  });
  it("rejects inverted capacity", () =>
    expect(tourInput.safeParse({ ...valid, minGuests: 9 }).success).toBe(
      false,
    ));
  it("uses readable ASCII slugs", () =>
    expect(slugify("Grafiti en Bogotá")).toBe("grafiti-en-bogota"));
});
