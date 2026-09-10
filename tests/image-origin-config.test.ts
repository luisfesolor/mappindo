import { afterEach, expect, it, vi } from "vitest";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.resetModules();
});
it("allows only the configured public origin and path, without query strings", async () => {
  vi.stubEnv("S3_PUBLIC_ORIGIN", "https://pub-example.r2.dev/public/");
  const { default: config } = await import("../next.config");
  expect(config.images?.remotePatterns).toEqual([
    {
      protocol: "https",
      hostname: "pub-example.r2.dev",
      port: "",
      pathname: "/public/**",
      search: "",
    },
  ]);
});
it("does not allow remote images when no origin is configured", async () => {
  vi.stubEnv("S3_PUBLIC_ORIGIN", "");
  const { default: config } = await import("../next.config");
  expect(config.images?.remotePatterns).toEqual([]);
});
it("rejects wildcard origins", async () => {
  vi.stubEnv("S3_PUBLIC_ORIGIN", "https://*.r2.dev");
  await expect(import("../next.config")).rejects.toThrow("S3_PUBLIC_ORIGIN");
});
