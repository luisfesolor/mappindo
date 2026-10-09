import { afterEach, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});

it.each([undefined, "0", "1"])(
  "uses only build flag %s for global static noindex, without APP_ORIGIN",
  async (flag) => {
    vi.stubEnv("APP_ORIGIN", undefined);
    vi.stubEnv("MAPPINDO_NOINDEX", flag);
    const { default: config } = await import("../next.config");
    const rules = await config.headers!();
    const global = rules.find((rule) => rule.source === "/(.*)")!;
    expect(global.headers.some((header) => header.key === "X-Robots-Tag")).toBe(
      flag === "1",
    );
    for (const source of ["/admin/:path*", "/api/admin/:path*", "/api/:path*", "/profile/:path*", "/saved/:path*", "/bookings/:path*", "/provider/:path*", "/login/:path*", "/register/:path*", "/reset-password/:path*", "/forgot-password/:path*", "/account/:path*", "/become-provider/:path*", "/welcome/:path*", "/email-verified/:path*"]) {
      expect(
        rules.find((rule) => rule.source === source)?.headers,
      ).toContainEqual({
        key: "X-Robots-Tag",
        value: "noindex, nofollow, noarchive",
      });
    }
  },
);

it("keeps runtime domain protection even when the build flag permits indexing", async () => {
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const { siteIndexingAllowed } = await import("../src/lib/site-indexing");
  for (const origin of [
    undefined,
    "http://localhost:3000",
    "https://staging.mappindo.com",
    "https://preview.example.test",
    "https://mappindo.com.evil.test",
  ]) {
    vi.stubEnv("APP_ORIGIN", origin);
    expect(siteIndexingAllowed()).toBe(false);
  }
  for (const origin of ["https://mappindo.com", "https://www.mappindo.com"]) {
    vi.stubEnv("APP_ORIGIN", origin);
    expect(siteIndexingAllowed()).toBe(true);
  }
  vi.stubEnv("MAPPINDO_NOINDEX", "1");
  expect(siteIndexingAllowed()).toBe(false);
});
