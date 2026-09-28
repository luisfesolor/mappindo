import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("adds only the existing traveler 1 to credential auth inside the guarded development seed", () => {
  const source = readFileSync(new URL("../prisma/seed-development.ts", import.meta.url), "utf8");
  const traveler = source.slice(source.indexOf("const travelers ="), source.indexOf("for (const [key, ratings]"));
  expect(source).toContain("assertDevelopmentSeed(process.env.NODE_ENV, process.env.DATABASE_URL!)");
  expect(source).toContain('hashPassword("MappindoDemo2026!")');
  expect(traveler).toContain('if (i === 1)');
  expect(traveler).toContain('id: "dev-seed-account-traveler-1"');
  expect(traveler).toContain('userId: "dev-seed-traveler-1"');
  expect(traveler).toContain('providerId: "credential"');
  expect(traveler).toContain('role: "USER"');
  expect(traveler).not.toContain('role: "PROVIDER"');
  expect(traveler).not.toContain('role: "ADMIN"');
  expect(traveler).not.toContain("providerProfile");
});
