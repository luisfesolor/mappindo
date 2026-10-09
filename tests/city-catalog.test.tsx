import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cityPath } from "@/modules/tours/home-url";

vi.mock("server-only", () => ({}));
const query = vi.hoisted(() => ({ cities: vi.fn(), city: vi.fn(), aggregate: vi.fn(), groups: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: () => ({
  operatingCity: { findMany: query.cities, findFirst: query.city },
  tour: { aggregate: query.aggregate, groupBy: query.groups },
}) }));
vi.mock("@/components/discovery", () => ({ Discovery: () => null }));

import { publicCatalogCities, publicCityCatalog } from "@/modules/tours/city-catalog";
import CityExperiences, { generateMetadata } from "@/app/experiences/[city]/page";
import Experiences from "@/app/experiences/page";

const cityUpdated = new Date("2026-09-20T12:00:00Z");
const planUpdated = new Date("2026-10-05T12:00:00Z");
const bogota = { slug: "bogota", name: "Bogotá", updatedAt: cityUpdated };
const inventory = {
  _count: { _all: 3 },
  _min: { priceCop: 75000, durationMinutes: 90 },
  _max: { durationMinutes: 180, updatedAt: planUpdated },
};
const visible = { status: "PUBLISHED", moderationBlockedAt: null, provider: { user: { suspendedAt: null } } };
const props = (searchParams = {}) => ({ params: Promise.resolve({ city: "bogota" }), searchParams: Promise.resolve(searchParams) });

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("APP_ORIGIN", "https://mappindo.com");
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  query.city.mockResolvedValue(bogota);
  query.cities.mockResolvedValue([bogota]);
  query.aggregate.mockResolvedValue(inventory);
  query.groups.mockResolvedValue([{ categoryId: "coffee", _count: { _all: 1 } }, { categoryId: "culture", _count: { _all: 2 } }]);
});
afterEach(() => vi.unstubAllEnvs());

describe("public city catalog eligibility", () => {
  it("lists only operating cities with eligible inventory and actual modification dates", async () => {
    query.cities.mockResolvedValue([bogota, { ...bogota, slug: "sin-planes", name: "Sin planes" }]);
    query.groups.mockResolvedValue([{ citySlug: "bogota", _max: { updatedAt: planUpdated } }]);
    expect(await publicCatalogCities()).toEqual([{ ...bogota, updatedAt: planUpdated }]);
    expect(query.cities).toHaveBeenCalledWith(expect.objectContaining({ where: { active: true } }));
    expect(query.groups).toHaveBeenCalledWith(expect.objectContaining({ where: { ...visible, citySlug: { in: ["bogota", "sin-planes"] } } }));
  });

  it("does not query inventory when no operating city is active", async () => {
    query.cities.mockResolvedValue([]);
    expect(await publicCatalogCities()).toEqual([]);
    expect(query.groups).not.toHaveBeenCalled();
  });

  it("describes only public plan aggregates, without invented availability or professional status", async () => {
    const result = await publicCityCatalog("bogota");
    expect(result).toMatchObject({ count: 3, minPriceCop: 75000, minDuration: 90, maxDuration: 180, categories: ["Cultura e historia", "Café"] });
    expect(result?.summary).toBe("3 planes publicados en Bogotá. Cultura e historia, Café. Desde $75.000 COP por persona. Duración: de 90 a 180 minutos aprox.");
    expect(result?.summary).not.toMatch(/disponibles|verificad|certificad|pago online/i);
    expect(query.city).toHaveBeenCalledWith(expect.objectContaining({ where: { slug: "bogota", active: true } }));
    expect(query.aggregate).toHaveBeenCalledWith(expect.objectContaining({ where: { ...visible, citySlug: "bogota" } }));
    expect(query.groups).toHaveBeenCalledWith(expect.objectContaining({ where: { ...visible, citySlug: "bogota" } }));
  });

  it.each(["../bogota", "Bogotá", "", "a".repeat(101)])("rejects malformed city slug %s without querying", async slug => {
    expect(await publicCityCatalog(slug)).toBeNull();
    expect(query.city).not.toHaveBeenCalled();
  });

  it("does not create a landing for inactive, unknown or empty destinations", async () => {
    query.city.mockResolvedValue(null);
    expect(await publicCityCatalog("bogota")).toBeNull();
    expect(query.aggregate).not.toHaveBeenCalled();
    await expect(generateMetadata(props())).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(CityExperiences(props())).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    query.city.mockResolvedValue(bogota);
    query.aggregate.mockResolvedValue({ ...inventory, _count: { _all: 0 } });
    expect(await publicCityCatalog("bogota")).toBeNull();
    await expect(generateMetadata(props())).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(CityExperiences(props())).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});

describe("city and legacy catalog URLs", () => {
  it("keeps the selected city when filters and page numbers are present", () => {
    expect(cityPath("bogota", { destination: "Medellín", q: " café ", category: "coffee", sort: "price", page: "2", pageSize: "6" }))
      .toBe("/experiences/bogota?q=caf%C3%A9&category=coffee&sort=price&page=2");
    expect(cityPath("bogota", { page: "1" })).toBe("/experiences/bogota");
    expect(cityPath("bogota", { page: "999x" })).toBe("/experiences/bogota");
  });

  it("uses public self-canonicals and indexable pagination, with noindex filters", async () => {
    const metadata = await generateMetadata(props({ page: "2" }));
    expect(metadata.alternates?.canonical).toBe("https://mappindo.com/experiences/bogota?page=2");
    expect(metadata.title).toBe("Experiencias y planes en Bogotá");
    expect(metadata.robots).toEqual({ index: true, follow: true });
    for (const filter of [{ q: "cafe" }, { category: "coffee" }, { sort: "price" }])
      expect((await generateMetadata(props(filter))).robots).toEqual({ index: false, follow: true });
    vi.stubEnv("APP_ORIGIN", "https://staging.mappindo.com");
    const staging = await generateMetadata(props());
    expect(staging.alternates?.canonical).toBe("https://mappindo.com/experiences/bogota");
    expect(staging.robots).toEqual({ index: false, follow: false });
  });

  it("keeps metadata concise when a city has all category types", async () => {
    query.groups.mockResolvedValue(["coffee", "culture", "food", "nightlife", "nature", "art"].map(categoryId => ({ categoryId })));
    const metadata = await generateMetadata(props());
    expect(metadata.description?.length).toBeLessThanOrEqual(160);
    expect(metadata.description).toContain("3 planes publicados en Bogotá");
    expect((await publicCityCatalog("bogota"))?.summary.length).toBeGreaterThan(160);
  });

  it("redirects legacy catalog and removed city parameters with permanent local destinations", async () => {
    await expect(Experiences({ searchParams: Promise.resolve({ category: "coffee", destination: "Bogotá", page: "2" }) }))
      .rejects.toMatchObject({ digest: "NEXT_REDIRECT;replace;/?destination=Bogot%C3%A1&category=coffee&page=2;308;" });
    await expect(CityExperiences(props({ destination: "Medellín", q: "cafe" })))
      .rejects.toMatchObject({ digest: "NEXT_REDIRECT;replace;/experiences/bogota?q=cafe;308;" });
  });
});
