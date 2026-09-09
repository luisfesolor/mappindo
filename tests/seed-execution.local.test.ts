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
          `SELECT 'user' AS kind,id,to_jsonb(u) AS data FROM "User" u WHERE id LIKE 'dev-seed-user-%' UNION ALL SELECT 'profile',id,to_jsonb(p) FROM "ProviderProfile" p WHERE id LIKE 'dev-seed-provider-%' UNION ALL SELECT 'plan',id,to_jsonb(t) FROM "Tour" t WHERE id LIKE 'dev-seed-plan-%' UNION ALL SELECT 'stop',id,to_jsonb(s) FROM "TourStop" s WHERE id LIKE 'dev-seed-plan-%' ORDER BY kind,id`,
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
    } finally {
      await db.end();
      vi.unstubAllEnvs();
    }
  },
  30000,
);
