import { describe, it, expect } from "vitest";
import {
  safeReturnTo,
  CREATE_PLAN_PATH,
  loginPath,
} from "../src/modules/auth/return-to";
import { assertDevelopmentSeed } from "../prisma/seed-development";
describe("safe login destination", () => {
  it("preserves the plan creator", () => {
    expect(safeReturnTo(CREATE_PLAN_PATH)).toBe(CREATE_PLAN_PATH);
    expect(loginPath(CREATE_PLAN_PATH)).toContain(
      encodeURIComponent(CREATE_PLAN_PATH),
    );
  });
  it.each([
    "https://evil.test",
    "//evil.test",
    "/\\evil.test",
    "%2f%2fevil.test",
    "/%2f%2fevil.test",
    "/provider/experiences/new?returnTo=https://evil.test",
    " javascript:alert(1)",
    [CREATE_PLAN_PATH],
    undefined,
  ])("rejects unsafe or unapproved destination %s", (value) => {
    expect(safeReturnTo(value)).toBe("/");
  });
});
describe("demo seed isolation", () => {
  it("rejects production even on localhost", () =>
    expect(() =>
      assertDevelopmentSeed("production", "postgresql://localhost/mappindo"),
    ).toThrow());
  it("rejects missing environment and remote databases", () => {
    expect(() =>
      assertDevelopmentSeed(undefined, "postgresql://localhost/mappindo"),
    ).toThrow();
    expect(() =>
      assertDevelopmentSeed(
        "development",
        "postgresql://db.example.test/mappindo",
      ),
    ).toThrow();
  });
  it("allows explicit local development", () =>
    expect(() =>
      assertDevelopmentSeed("development", "postgresql://localhost/mappindo"),
    ).not.toThrow());
});
