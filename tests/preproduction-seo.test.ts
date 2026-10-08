import { afterEach, expect, it, vi } from "vitest";
import { siteIndexingAllowed } from "@/lib/site-indexing";
import { publicMetadata } from "@/lib/site-metadata";

vi.mock("server-only", () => ({}));
const query = vi.hoisted(() => ({ tour: vi.fn(), providerProfile: vi.fn(), legalDocumentVersion: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: () => Object.fromEntries(Object.entries(query).map(([name, findMany]) => [name, { findMany }])) }));
import sitemap from "@/app/sitemap";
afterEach(() => { vi.unstubAllEnvs(); vi.clearAllMocks(); });

it.each(["http://localhost:3000", "https://staging.mappindo.com", "https://preview.example.com", "https://mappindo.com.evil.test"])("keeps %s non-indexable even without the flag", async origin => {
  vi.stubEnv("APP_ORIGIN", origin); vi.stubEnv("MAPPINDO_NOINDEX", "0");
  expect(siteIndexingAllowed()).toBe(false);
  expect(await sitemap()).toEqual([]);
  expect(query.tour).not.toHaveBeenCalled();
});
it("publishes canonical and social metadata only for the public host", () => {
  vi.stubEnv("APP_ORIGIN", "https://mappindo.com"); vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const metadata = publicMetadata("Plan local", "Descripción del plan", "/experiences/bogota/plan", "/demo/cover.jpg");
  expect(metadata.alternates?.canonical).toBe("https://mappindo.com/experiences/bogota/plan");
  expect(metadata.robots).toEqual({ index: true, follow: true });
  expect(metadata.twitter).toMatchObject({ card: "summary_large_image", title: "Plan local" });
  vi.stubEnv("MAPPINDO_NOINDEX", "1"); expect(siteIndexingAllowed()).toBe(false);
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
