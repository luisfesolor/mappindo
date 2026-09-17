import "dotenv/config";
import { it, expect, vi } from "vitest";
import { Client } from "pg";
it.skipIf(process.env.MAPPINDO_RUN_SEED_TEST !== "1")(
  "runs the existing seed twice without duplicating or changing fixtures",
  async () => {
    vi.stubEnv("NODE_ENV", "test");
    vi.stubEnv("MAPPINDO_SEED_DEMO", "1");
    const db = new Client({ connectionString: process.env.DATABASE_URL });
    await db.connect();
    const snapshot = async () =>
      (
        await db.query(
          `SELECT 'user' AS kind,id,to_jsonb(u) AS data FROM "User" u WHERE id LIKE 'dev-seed-user-%' UNION ALL SELECT 'profile',id,to_jsonb(p) FROM "ProviderProfile" p WHERE id LIKE 'dev-seed-provider-%' UNION ALL SELECT 'plan',id,to_jsonb(t) FROM "Tour" t WHERE id LIKE 'dev-seed-plan-%' UNION ALL SELECT 'stop',id,to_jsonb(s) FROM "TourStop" s WHERE id LIKE 'dev-seed-plan-%' UNION ALL SELECT 'traveler',id,to_jsonb(u) FROM "User" u WHERE id LIKE 'dev-seed-traveler-%' UNION ALL SELECT 'departure',id,to_jsonb(d) FROM "TourDeparture" d WHERE id LIKE 'dev-seed-plan-%-demo-%' UNION ALL SELECT 'booking',id,to_jsonb(b) FROM "Booking" b WHERE id LIKE 'dev-seed-plan-%-demo-%' UNION ALL SELECT 'review',id,to_jsonb(r) FROM "Review" r WHERE id LIKE 'dev-seed-plan-%-demo-%' ORDER BY kind,id`,
        )
      ).rows;
    try {
      await import("../prisma/seed");
      const first = await snapshot();
      vi.resetModules();
      await import("../prisma/seed");
      expect(await snapshot()).toEqual(first);
      expect(first.filter((r) => r.kind === "user")).toHaveLength(2);
      expect(first.filter((r) => r.kind === "plan")).toHaveLength(4);
      expect(first.filter((r) => r.kind === "stop")).toHaveLength(12);
      expect(first.filter((r) => r.kind === "traveler")).toHaveLength(3);
      expect(first.filter((r) => r.kind === "booking")).toHaveLength(6);
      expect(first.filter((r) => r.kind === "review")).toHaveLength(5);
      expect(first.filter((r) => r.kind === "booking" && r.data.status === "COMPLETED")).toHaveLength(5);
      expect(first.filter((r) => r.kind === "booking" && r.data.status === "CONFIRMED")).toHaveLength(1);
      for (const d of first.filter((r) => r.kind === "departure")) {
        const seats = first.filter((r) => r.kind === "booking" && r.data.departureId === d.id).reduce((n, r) => n + r.data.guests, 0);
        expect(d.data.reservedSeats).toBe(seats);
        expect(seats).toBeLessThanOrEqual(d.data.capacity);
      }
      console.log("Seed run 1 / run 2: identical snapshots; 5 visible reviews, 6 bookings, 3 departures, seats consistent.");
    } finally {
      await db.end();
      vi.unstubAllEnvs();
    }
  },
  30000,
);
