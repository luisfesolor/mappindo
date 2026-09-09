import { describe, expect, it } from "vitest";
import {
  normalizeSearch,
  rankPlans,
  type SearchPlan,
} from "@/modules/tours/search";
const plan = (
  id: string,
  name: string,
  categoryId: string,
  description = "",
): SearchPlan => ({
  id,
  name,
  categoryId,
  description,
  area: "Centro",
  city: "Bogotá",
  priceCop: 85000,
  publishedAt: new Date("2026-09-08"),
});
const plans = [
  plan("coffee", "Café del barrio", "coffee"),
  plan("beer", "Birras en el centro", "nightlife"),
  plan("night", "Bogotá de noche", "nightlife"),
  plan("food", "Mercados y sabores", "food"),
  plan("history", "Patrimonio colonial", "culture"),
  plan("nature", "Senderos verdes", "nature"),
  plan("art", "Taller de pintura", "art"),
];
const ids = (q: string, data = plans) =>
  rankPlans(data, q).map((m) => m.plan.id);
describe("discovery normalization, intent and ranking", () => {
  it.each(["cafe", "CAFÉ", " Cafe ", "café!!!"])("normalizes %s", (q) =>
    expect(normalizeSearch(q)).toBe("cafe"),
  );
  it("normalizes punctuation and repeated whitespace", () =>
    expect(normalizeSearch("  Café,   y\t HISTORIA! ")).toBe(
      "cafe y historia",
    ));
  it.each(["cafe", "café", "coffee", "cafes", "cafeterías", "brunch"])(
    "finds coffee first for %s",
    (q) => expect(ids(q).slice(0, 2)).toEqual(["coffee", "food"]),
  );
  it.each(["cerveza", "birras", "cervezas", "brewery"])(
    "ranks beer ahead of related nightlife for %s",
    (q) => expect(ids(q).slice(0, 2)).toEqual(["beer", "night"]),
  );
  it.each(["fiesta", "rumba"])("finds nightlife for %s", (q) =>
    expect(ids(q)).toEqual(["beer", "night"]),
  );
  it.each(["comida", "restaurante", "restaurantes"])(
    "finds food before related coffee for %s",
    (q) => expect(ids(q).slice(0, 2)).toEqual(["food", "coffee"]),
  );
  it.each(["historia", "museo", "museos"])("finds culture for %s", (q) =>
    expect(ids(q)[0]).toBe("history"),
  );
  it("does not fill nature results with unrelated city plans", () =>
    expect(ids("naturaleza")).toEqual(["nature"]));
  it("does not match inside another word or discard unknown qualifiers", () => {
    expect(ids("mar")).toEqual([]);
    expect(ids("cafe submarino")).toEqual([]);
    expect(ids("astronautas")).toEqual([]);
  });
  it("orders title, category, synonym, description and affinity", () => {
    const data = [
      plan("related", "Almuerzo", "food"),
      plan("body", "Paseo", "culture", "Probamos café"),
      plan("synonym", "Un tinto", "culture"),
      plan("category", "Del grano a la taza", "coffee"),
      plan("title", "Café", "food"),
    ];
    expect(ids("cafe", data)).toEqual([
      "title",
      "category",
      "synonym",
      "body",
      "related",
    ]);
  });
  it("marks only fallback affinity and honors explicit price sorting", () => {
    expect(rankPlans([plans[3]], "coffee")[0].related).toBe(true);
    expect(
      rankPlans(
        [
          { ...plans[0], priceCop: 90000 },
          { ...plans[3], priceCop: 20000 },
        ],
        "coffee",
        "price",
      )[0].plan.id,
    ).toBe("food");
  });
});
