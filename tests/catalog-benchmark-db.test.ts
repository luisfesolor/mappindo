import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { performance } from "node:perf_hooks";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

vi.mock("server-only", () => ({}));
const mocked = vi.hoisted(() => ({ db: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: mocked.db }));
import { discover } from "@/modules/tours/discovery";

describe.skipIf(process.env.MAPPINDO_CATALOG_DB_TEST !== "1")(
  "isolated catalog growth measurement",
  () => {
    let client: PrismaClient;
    let providerId: string;
    const prefix = `catalog-benchmark-${crypto.randomUUID()}`;
    const city = prefix;
    const stats = { queries: 0, candidates: 0 };

    beforeAll(async () => {
      const url = new URL(process.env.DATABASE_URL!);
      expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
      expect(url.pathname).toMatch(/^\/mappindo_e1b_test_[a-z0-9_]+$/);
      client = new PrismaClient({
        adapter: new PrismaPg({ connectionString: url.toString(), max: 3 }),
      });
      const measured = client.$extends({
        query: {
          tour: {
            async findMany({ args, query }) {
              stats.queries++;
              const rows = await query(args);
              if (args.select?.id && !args.include)
                stats.candidates += rows.length;
              return rows;
            },
            async count({ args, query }) {
              stats.queries++;
              return query(args);
            },
          },
        },
      });
      mocked.db.mockReturnValue(measured);
      await client.user.create({
        data: {
          id: prefix,
          email: `${prefix}@example.test`,
          name: "Catalog benchmark",
        },
      });
      providerId = (
        await client.providerProfile.create({
          data: {
            userId: prefix,
            type: "LOCAL_HOST",
            displayName: "Catalog benchmark",
            city,
            bio: "",
            languages: ["es"],
          },
        })
      ).id;
      await client.tourCategory.upsert({
        where: { id: "coffee" },
        create: { id: "coffee", name: "Café" },
        update: {},
      });
    });

    afterAll(async () => {
      if (!client) return;
      if (providerId) {
        await client.tour.deleteMany({ where: { providerId } });
        await client.providerProfile.delete({ where: { id: providerId } });
        await client.user.delete({ where: { id: prefix } });
      }
      await client.$disconnect();
    });

    it("measures browse, search and destination across 12, 60, 300 and 1000 plans", async () => {
      let existing = 0;
      const browseBaseline = await client.tour.count({
        where: { status: "PUBLISHED", provider: { user: { suspendedAt: null } } },
      });
      for (const total of [12, 60, 300, 1000]) {
        await client.tour.createMany({
          data: Array.from({ length: total - existing }, (_, offset) => {
            const i = existing + offset;
            return {
              id: `${prefix}-${String(i).padStart(4, "0")}`,
              providerId,
              categoryId: "coffee",
              slug: `${prefix}-${i}`,
              city,
              citySlug: "bogota",
              area: "Centro",
              name: `Café sintético ${prefix} ${i}`,
              description: "Paseo de café para medir el catálogo",
              durationMinutes: 60,
              priceCop: 10000 + i,
              minGuests: 1,
              maxGuests: 6,
              languages: ["es"],
              includes: "",
              excludes: "",
              recommendations: "",
              cancellationPolicy: "Prueba",
              status: "PUBLISHED" as const,
              publishedAt: new Date("2026-01-01"),
            };
          }),
        });
        existing = total;
        // Browse intentionally includes published plans left by other test fixtures.
        const browseTotal = await client.tour.count({
          where: { status: "PUBLISHED", provider: { user: { suspendedAt: null } } },
        });
        expect(browseTotal).toBe(browseBaseline + total);
        for (const [scenario, params] of [
          ["browse", { pageSize: "9", page: "2" }],
          ["search", { q: prefix, pageSize: "9", page: "2" }],
          ["destination", { destination: city, pageSize: "6", page: "2" }],
        ] as const) {
          stats.queries = 0;
          stats.candidates = 0;
          const before = process.memoryUsage().heapUsed;
          const start = performance.now();
          const result = await discover(params);
          const elapsed = performance.now() - start;
          const heapDelta = process.memoryUsage().heapUsed - before;
          const expectedTotal = scenario === "browse" ? browseTotal : total;
          expect(result.total).toBe(expectedTotal);
          const size = scenario === "destination" ? 6 : 9;
          expect(result.tours.length).toBe(
            Math.min(size, Math.max(0, expectedTotal - size)),
          );
          console.log(
            `CATALOG_BENCH ${JSON.stringify({ total, scenario, ms: +elapsed.toFixed(1), candidates: stats.candidates, queries: stats.queries, heapDeltaKiB: Math.round(heapDelta / 1024) })}`,
          );
        }
      }
    }, 120000);
  },
);
