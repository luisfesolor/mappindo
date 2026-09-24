import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
vi.mock("server-only", () => ({}));
const mocked = vi.hoisted(() => ({ db: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: mocked.db }));
import { discover } from "@/modules/tours/discovery";
import { hostSuggestions, publicHostCatalog } from "@/modules/providers/catalog";

describe.skipIf(process.env.MAPPINDO_CATALOG_DB_TEST !== "1")("isolated catalog database", () => {
  let client: PrismaClient;
  let owner: string;
  let provider: string;
  const prefix = `catalog-${crypto.randomUUID()}`;
  const city = prefix;
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
    expect(url.pathname).toMatch(/^\/mappindo_e1b_test_[a-z0-9_]+$/);
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString(), max: 3 }) });
    mocked.db.mockReturnValue(client);
    owner = (await client.user.create({ data: { id: prefix, email: `${prefix}@example.test`, name: "Catalog fixture" } })).id;
    provider = (await client.providerProfile.create({ data: { userId: owner, type: "LOCAL_HOST", displayName: `Martín ${prefix}`, city, bio: "", languages: ["es"] } })).id;
    await client.tourCategory.upsert({ where: { id: "coffee" }, create: { id: "coffee", name: "Café" }, update: {} });
    await client.tour.createMany({ data: Array.from({ length: 67 }, (_, i) => ({
      id: `${prefix}-${String(i).padStart(3, "0")}`, providerId: provider, categoryId: "coffee", name: `Café ${i}`, slug: `${prefix}-${i}`, city, citySlug: prefix,
      description: "Experiencia sintética", durationMinutes: 60, priceCop: 10000 + i, minGuests: 1, maxGuests: 6,
      languages: ["es"], includes: "", excludes: "", recommendations: "", cancellationPolicy: "Prueba", status: "PUBLISHED", publishedAt: new Date("2026-01-01"),
    })) });
  });
  afterAll(async () => {
    if (!client) return;
    if (provider) await client.tour.deleteMany({ where: { providerId: provider } });
    if (provider) await client.providerProfile.delete({ where: { id: provider } });
    if (owner) await client.user.delete({ where: { id: owner } });
    await client.$disconnect();
  });
  it("counts all matches, preserves stable order and exposes rows beyond 60", async () => {
    for (const size of [6, 9]) {
      const seen: string[] = [];
      for (let n = 1; n <= Math.ceil(67 / size); n++) {
        const page = await discover({ destination: city, q: "cafe", sort: "price", pageSize: String(size), page: String(n) });
        expect(page.total).toBe(67);
        seen.push(...page.tours.map(t => t.id));
      }
      expect(new Set(seen).size).toBe(67);
      expect(seen.at(-1)).toBe(`${prefix}-066`);
    }
    const empty = await discover({ destination: city, q: "inexistente" });
    expect(empty.total).toBe(0);
  });
  it("finds the accented guide by ID, keeps the ranking and excludes suspended owners", async () => {
    expect((await hostSuggestions(`Martin ${prefix}`)).map(h => h.id)).toEqual([provider]);
    expect((await publicHostCatalog(prefix)).total).toBe(1);
    await client.user.update({ where: { id: owner }, data: { suspendedAt: new Date() } });
    expect((await discover({ destination: city })).total).toBe(0);
    expect(await hostSuggestions(prefix)).toEqual([]);
  });
});
