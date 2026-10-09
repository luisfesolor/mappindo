import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { siteIndexingAllowed } from "@/lib/site-indexing";
import { publicMetadata } from "@/lib/site-metadata";

vi.mock("server-only", () => ({}));
const query = vi.hoisted(() => ({ tour: vi.fn(), providerProfile: vi.fn(), legalDocumentVersion: vi.fn() }));
const cities = vi.hoisted(() => vi.fn());
vi.mock("@/modules/tours/city-catalog", () => ({ publicCatalogCities: cities }));
vi.mock("@/lib/db", () => ({ db: () => Object.fromEntries(Object.entries(query).map(([name, findMany]) => [name, { findMany }])) }));
import sitemap from "@/app/sitemap";
beforeEach(() => cities.mockResolvedValue([]));
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it.each(["http://localhost:3000", "https://staging.mappindo.com", "https://preview.example.com", "https://mappindo.com.evil.test"])("keeps %s non-indexable even without the flag", async origin => {
  vi.stubEnv("APP_ORIGIN", origin); vi.stubEnv("MAPPINDO_NOINDEX", "0");
  expect(siteIndexingAllowed()).toBe(false);
  expect(await sitemap()).toEqual([]);
  expect(query.tour).not.toHaveBeenCalled();
  expect(cities).not.toHaveBeenCalled();
});
it("adds only eligible city catalog URLs with real catalog modification dates", async () => {
  vi.stubEnv("APP_ORIGIN", "https://mappindo.com"); vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const updated = new Date("2026-10-01T09:00:00Z");
  cities.mockResolvedValue([{ slug: "bogota", name: "Bogotá", updatedAt: updated }]);
  query.tour.mockResolvedValue([]);
  query.providerProfile.mockResolvedValue([]);
  query.legalDocumentVersion.mockResolvedValue([]);
  expect(await sitemap()).toEqual([
    { url: "https://mappindo.com/" },
    { url: "https://mappindo.com/hosts" },
    { url: "https://mappindo.com/contacto" },
    { url: "https://mappindo.com/experiences/bogota", lastModified: updated },
  ]);
});
it("publishes canonical public metadata with indexing controlled independently", () => {
  vi.stubEnv("APP_ORIGIN", "https://mappindo.com"); vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const metadata = publicMetadata("Plan local", "Descripción del plan", "/experiences/bogota/plan", "/demo/cover.jpg");
  expect(metadata.alternates?.canonical).toBe("https://mappindo.com/experiences/bogota/plan");
  expect(metadata.robots).toEqual({ index: true, follow: true });
  expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: "Plan local" });
  vi.stubEnv("MAPPINDO_NOINDEX", "1"); expect(siteIndexingAllowed()).toBe(false);
});
it("uses canonical non-www sitemap URLs and genuine modification dates without private records", async () => {
  vi.stubEnv("APP_ORIGIN", "https://www.mappindo.com"); vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const updated = new Date("2026-09-28T13:42:00Z");
  const published = new Date("2026-09-20T10:00:00Z");
  query.tour.mockResolvedValue([{ citySlug: "bogota", slug: "plan", updatedAt: updated }]);
  query.providerProfile.mockResolvedValue([{ id: "host", updatedAt: updated }]);
  query.legalDocumentVersion.mockResolvedValue([{ documentKey: "USER_TERMS", publishedAt: published }, { documentKey: "PRIVATE_INTERNAL", publishedAt: published }]);
  const entries = await sitemap();
  expect(entries).toContainEqual({ url: "https://mappindo.com/experiences/bogota/plan", lastModified: updated });
  expect(entries).toContainEqual({ url: "https://mappindo.com/legal/terminos", lastModified: published });
  expect(entries.find(entry => entry.url === "https://mappindo.com/hosts/host")).toEqual({ url: "https://mappindo.com/hosts/host" });
  expect(entries.filter(entry => entry.url.includes("legal/"))).toHaveLength(1);
  expect(entries.every(entry => new URL(entry.url).origin === "https://mappindo.com")).toBe(true);
  expect(entries.filter(entry => ["/", "/hosts", "/contacto"].includes(new URL(entry.url).pathname)).every(entry => !entry.lastModified)).toBe(true);
  expect(entries.some(entry => entry.url.endsWith("/experiences"))).toBe(false);
});
it("includes only eligible public records in sitemap queries", async () => {
  vi.stubEnv("APP_ORIGIN", "https://mappindo.com"); vi.stubEnv("MAPPINDO_NOINDEX", "0");
  query.tour.mockResolvedValue([{ citySlug: "bogota", slug: "plan", updatedAt: new Date("2026-10-07") }]);
  query.providerProfile.mockResolvedValue([{ id: "host", updatedAt: new Date("2026-10-07") }]);
  query.legalDocumentVersion.mockResolvedValue([{ documentKey: "USER_TERMS", publishedAt: new Date("2026-10-07") }]);
  const entries = await sitemap();
  expect(entries.map(e => e.url)).toContain("https://mappindo.com/hosts/host");
  expect(entries.map(e => e.url)).not.toContain("https://mappindo.com/provider");
  expect(query.tour).toHaveBeenCalledWith(expect.objectContaining({ where: { status: "PUBLISHED", moderationBlockedAt: null, provider: { user: { suspendedAt: null } } } }));
  expect(query.providerProfile).toHaveBeenCalledWith(expect.objectContaining({ where: { user: { suspendedAt: null }, tours: { some: { status: "PUBLISHED", moderationBlockedAt: null } } } }));
});
