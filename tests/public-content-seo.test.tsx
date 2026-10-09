import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { metadataExcerpt, publicHostData, touristTripData } from "@/lib/structured-data";

const query = vi.hoisted(() => ({ tour: vi.fn(), provider: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers({ "x-nonce": "nonce-for-test" }) }));
vi.mock("next/navigation", () => ({ notFound: () => { throw new Error("NEXT_HTTP_ERROR_FALLBACK;404"); } }));
vi.mock("@/lib/db", () => ({ db: () => ({
  tour: { findFirst: query.tour },
  providerProfile: { findFirst: query.provider },
}) }));
vi.mock("@/modules/reviews/queries", () => ({ publicPlanReviews: vi.fn(), reviewReputation: vi.fn() }));
vi.mock("@/modules/bookings/queries", () => ({ availableDepartures: vi.fn() }));
vi.mock("@/modules/legal/service", () => ({ publishedLegal: vi.fn() }));
vi.mock("@/modules/tours/saved", () => ({ savedPlans: vi.fn() }));
vi.mock("@/modules/storage/s3", () => ({ publicImage: (key: string) => `https://images.example.test/${key}` }));
vi.mock("@/components/booking-selector", () => ({ BookingSelector: () => null }));
vi.mock("@/components/public-route", () => ({ PublicRoute: () => null }));

import { StructuredData } from "@/components/structured-data";
import { generateMetadata as tourMetadata } from "@/app/experiences/[city]/[slug]/page";
import { generateMetadata as hostMetadata } from "@/app/hosts/[id]/page";

const tour = {
  id: "tour-public",
  name: "Camina por el centro",
  description: "Conoce la historia de sus plazas con una anfitriona local.",
  city: "Bogotá",
  citySlug: "bogota",
  slug: "camina-por-el-centro",
  durationMinutes: 150,
  priceCop: 95000,
  coverPhotoUrl: "/demo/bogota.jpg",
  images: [],
  stops: [
    { name: "Plaza de Bolívar", description: "Nuestra primera parada", address: "Carrera 7, Bogotá" },
    { name: "Museo", description: "", address: "" },
  ],
  provider: { id: "host-public", displayName: "Ana Torres" },
};
const host = {
  id: "host-public", displayName: "Ana Torres", city: "Bogotá",
  bio: "Conoce conmigo las historias de mi ciudad.", languages: ["es", "en"],
  type: "PROFESSIONAL_GUIDE", verifications: [{ kind: "PROFESSIONAL", status: "PENDING" }],
  photoUrl: "", photoKey: null,
  user: { avatarMode: "PRESET", avatarPresetId: "avatar_02", photoKey: null, image: null },
};
const props = { params: Promise.resolve({ city: tour.citySlug, slug: tour.slug }), searchParams: Promise.resolve({}) };
beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("APP_ORIGIN", "https://mappindo.com");
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  query.tour.mockResolvedValue(tour);
  query.provider.mockResolvedValue(host);
});
afterEach(() => vi.unstubAllEnvs());

describe("public experience and host metadata", () => {
  it.each([undefined, "http://localhost:3000", "https://staging.mappindo.com"])("keeps public canonicals valid when runtime origin is %s", async origin => {
    vi.stubEnv("APP_ORIGIN", origin);
    const result = await tourMetadata(props);
    expect(result.alternates?.canonical).toBe("https://mappindo.com/experiences/bogota/camina-por-el-centro");
    expect(result.title).toBe("Camina por el centro · Bogotá");
    expect(result.description).toContain("Bogotá · 2,5 horas aprox.");
    expect(result.robots).toEqual({ index: false, follow: false });
  });

  it("uses only eligible tours and public verification status fields", async () => {
    await tourMetadata(props);
    expect(query.tour).toHaveBeenCalledWith(expect.objectContaining({
      where: { citySlug: "bogota", slug: tour.slug, status: "PUBLISHED", moderationBlockedAt: null, provider: { user: { suspendedAt: null } } },
      include: expect.objectContaining({ provider: { include: { user: expect.anything(), verifications: { select: { kind: true, status: true } } } } }),
    }));
  });

  it("describes only verified professional status and the supplied public biography", async () => {
    const props = { params: Promise.resolve({ id: host.id }) };
    expect((await hostMetadata(props)).description).toBe(`Anfitrión local en Bogotá. ${host.bio}`);
    query.provider.mockResolvedValue({ ...host, verifications: [{ kind: "PROFESSIONAL", status: "APPROVED" }] });
    expect((await hostMetadata(props)).description).toBe(`Guía profesional en Bogotá. ${host.bio}`);
    expect(query.provider).toHaveBeenCalledWith(expect.objectContaining({
      where: { id: host.id, user: { suspendedAt: null }, tours: { some: { status: "PUBLISHED", moderationBlockedAt: null } } },
      include: expect.objectContaining({ verifications: { select: { kind: true, status: true } }, tours: expect.objectContaining({ where: { status: "PUBLISHED", moderationBlockedAt: null } }) }),
    }));
  });

  it("terminates unavailable plan and host metadata with 404 before publishing public metadata", async () => {
    query.tour.mockResolvedValue(null);
    query.provider.mockResolvedValue(null);
    await expect(tourMetadata(props)).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
    await expect(hostMetadata({ params: Promise.resolve({ id: "unavailable" }) })).rejects.toThrow("NEXT_HTTP_ERROR_FALLBACK;404");
  });
});

describe("public structured data", () => {
  it("connects the real provider, ordered public itinerary, per-person price and canonical city", () => {
    const graph = touristTripData(tour, tour.coverPhotoUrl, true)["@graph"];
    expect(graph[0]).toMatchObject({
      "@type": "TouristTrip", "@id": "https://mappindo.com/experiences/bogota/camina-por-el-centro#trip",
      provider: { "@type": "Person", name: "Ana Torres", "@id": "https://mappindo.com/hosts/host-public#provider" },
      image: "https://mappindo.com/demo/bogota.jpg",
      offers: { price: 95000, priceCurrency: "COP", seller: { name: "Ana Torres" }, priceSpecification: { unitText: "persona" } },
      tripOrigin: { name: "Plaza de Bolívar", address: "Carrera 7, Bogotá" },
      itinerary: { numberOfItems: 2, itemListElement: [
        { position: 1, item: { name: "Plaza de Bolívar" } },
        { position: 2, item: { name: "Museo" } },
      ] },
    });
    expect(graph[1]).toMatchObject({ "@type": "BreadcrumbList", itemListElement: [
      { position: 1, item: "https://mappindo.com/" },
      { position: 2, item: "https://mappindo.com/experiences/bogota" },
      { position: 3, item: "https://mappindo.com/experiences/bogota/camina-por-el-centro" },
    ] });
    const json = JSON.stringify(graph);
    for (const invented of ["availability", "aggregateRating", "paymentAccepted", "validFrom", "priceValidUntil"])
      expect(json).not.toContain(invented);
  });

  it("does not link an ineligible city from a still-public experience", () => {
    const breadcrumbs = touristTripData(tour)["@graph"][1];
    expect(breadcrumbs).toMatchObject({ itemListElement: [
      { position: 1, item: "https://mappindo.com/" },
      { position: 2, item: "https://mappindo.com/experiences/bogota/camina-por-el-centro" },
    ] });
  });

  it.each([0, -1, NaN, 95.5])("omits an offer for an invalid or unprovided price %s", priceCop => {
    expect(touristTripData({ ...tour, priceCop })["@graph"][0]).not.toHaveProperty("offers");
  });

  it("omits unknown places/images and ignores unrelated private fields", () => {
    const withPrivateFields = { ...tour, stops: [], email: "private@example.test", internalNote: "secret", provider: { ...tour.provider, userId: "private-user" } };
    const trip = touristTripData(withPrivateFields, "javascript:alert(1)")["@graph"][0];
    expect(trip).not.toHaveProperty("image");
    expect(trip).not.toHaveProperty("itinerary");
    expect(trip).not.toHaveProperty("tripOrigin");
    expect(JSON.stringify(trip)).not.toMatch(/secret|private-user|private@example/);
  });

  it("represents a profile using only its public person and custom photo when supplied", () => {
    const profile = publicHostData({ ...host, email: "private@example.test" } as typeof host);
    expect(profile).toMatchObject({ "@type": "ProfilePage", mainEntity: {
      "@type": "Person", "@id": "https://mappindo.com/hosts/host-public#provider",
      name: "Ana Torres", description: host.bio, knowsLanguage: ["es", "en"],
    } });
    expect(profile.mainEntity).not.toHaveProperty("image");
    expect(JSON.stringify(profile)).not.toMatch(/email|verifications|avatar|internalNote|APPROVED|rating/);
    expect(publicHostData(host, "https://images.mappindo.com/avatar.jpg").mainEntity.image).toBe("https://images.mappindo.com/avatar.jpg");
  });

  it("retains the CSP nonce and escapes script terminators while preserving parseable JSON-LD", async () => {
    const data = touristTripData({ ...tour, name: "</script><script>alert(1)</script>" });
    const html = renderToStaticMarkup(await StructuredData({ data }));
    expect(html).toContain('nonce="nonce-for-test"');
    expect(html.match(/<script/g)).toHaveLength(1);
    const body = html.slice(html.indexOf(">") + 1, html.lastIndexOf("</script>"));
    expect(body).not.toContain("<");
    expect(JSON.parse(body)).toEqual(data);
  });

  it("keeps metadata excerpts readable without injecting or inventing content", () => {
    expect(metadataExcerpt("  Texto\n  público \t del plan.  ")).toBe("Texto público del plan.");
    const excerpt = metadataExcerpt("Historias de Bogotá. ".repeat(20));
    expect(excerpt.length).toBeLessThanOrEqual(160);
    expect(excerpt.endsWith("…")).toBe(true);
  });
});
