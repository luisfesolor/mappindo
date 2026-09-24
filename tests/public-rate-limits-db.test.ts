import "dotenv/config";
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { db } from "@/lib/db";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ route: vi.fn(), suggestions: vi.fn() }));
vi.mock("@/modules/maps/routing", () => ({ calculateWalkingRoute: mocks.route }));
vi.mock("@/modules/providers/catalog", () => ({ hostSuggestions: mocks.suggestions }));

import { GET as suggestions } from "@/app/api/hosts/suggestions/route";
import { POST as mapRoute } from "@/app/api/maps/route/route";
import { publicConsumerKey } from "@/lib/client-identity";

const proxySecret = "proxy-secret-for-synthetic-tests-123456789";
const trusted = (ip: string) => ({
  "x-real-ip": ip,
  "x-mappindo-proxy-secret": proxySecret,
});
const map = (ip: string, extra: Record<string, string> = {}) =>
  mapRoute(new Request("http://localhost:3000/api/maps/route", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
      ...trusted(ip),
      ...extra,
    },
    body: JSON.stringify({ coordinates: [[-74.1, 4.6], [-74.11, 4.61]] }),
  }));
const suggest = (ip: string) =>
  suggestions(new NextRequest("http://localhost:3000/api/hosts/suggestions?q=ana", {
    headers: trusted(ip),
  }));

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")(
  "public consumer and global limits on isolated PostgreSQL",
  () => {
    beforeAll(() => {
      expect(process.env.NODE_ENV).toBe("test");
      expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(
        /^\/mappindo_e1b_test_[a-f0-9]{12}$/,
      );
    });
    beforeEach(async () => {
      vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
      vi.stubEnv("MAPPINDO_PROXY_SECRET", proxySecret);
      vi.stubEnv("BETTER_AUTH_SECRET", "hash-secret-for-synthetic-tests-1234567890");
      await db().rateLimit.deleteMany();
      mocks.route.mockReset().mockResolvedValue({ distance: 100, duration: 60 });
      mocks.suggestions.mockReset().mockResolvedValue([]);
    });
    afterAll(async () => {
      vi.unstubAllEnvs();
      await db().$disconnect();
    });

    it("A exhausts only its own map quota while B retains capacity", async () => {
      for (let n = 0; n < 10; n++) expect((await map("192.0.2.1")).status).toBe(200);
      expect((await map("192.0.2.1")).status).toBe(429);
      expect((await map("192.0.2.2")).status).toBe(200);
      expect(mocks.route).toHaveBeenCalledTimes(11);
      const global = await db().rateLimit.findUniqueOrThrow({ where: { key: "app:maps-route:public" } });
      expect(global.count).toBe(11);
      expect((await db().rateLimit.findMany()).some((row) => row.key.includes("192.0.2."))).toBe(false);
    });

    it("keeps the global map ceiling across distinct consumers", async () => {
      for (const ip of ["192.0.2.1", "192.0.2.2", "192.0.2.3"])
        for (let n = 0; n < 10; n++) expect((await map(ip)).status).toBe(200);
      expect((await map("192.0.2.4")).status).toBe(429);
      expect(mocks.route).toHaveBeenCalledTimes(30);
    });

    it("suggestions use the same identity policy and preserve their global budget", async () => {
      for (let n = 0; n < 30; n++) expect((await suggest("192.0.2.1")).status).toBe(200);
      expect((await suggest("192.0.2.1")).status).toBe(429);
      expect((await suggest("192.0.2.2")).status).toBe(200);
      const rows = await db().rateLimit.findMany();
      expect(rows.some((row) => row.key === "app:host-suggestions:public" && row.count === 31)).toBe(true);
      expect(rows.filter((row) => row.key.startsWith("app:host-suggestions-consumer:ip:"))).toHaveLength(2);
      for (const ip of ["192.0.2.2", "192.0.2.3", "192.0.2.4"])
        for (let n = ip === "192.0.2.2" ? 1 : 0; n < 30; n++)
          expect((await suggest(ip)).status).toBe(200);
      expect((await suggest("192.0.2.5")).status).toBe(429);
      expect(mocks.suggestions).toHaveBeenCalledTimes(120);
    });

    it("ignores a forged client header and hashes the authenticated proxy address", async () => {
      const forged = { "x-forwarded-for": "198.51.100.7", "cf-connecting-ip": "198.51.100.8" };
      expect((await map("192.0.2.1", forged)).status).toBe(200);
      expect((await map("192.0.2.1", { ...forged, "x-forwarded-for": "203.0.113.9" })).status).toBe(200);
      const key = publicConsumerKey(new Headers(trusted("192.0.2.1")));
      expect((await db().rateLimit.findUniqueOrThrow({ where: { key: `app:maps-route-consumer:${key}` } })).count).toBe(2);
    });
  },
);
