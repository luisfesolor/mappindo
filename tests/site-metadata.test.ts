import { afterEach, expect, it, vi } from "vitest";
import { siteMetadata, siteTitle, siteDescription } from "@/lib/site-metadata";
import robots from "@/app/robots";
import { proxy } from "@/proxy";
import { NextRequest } from "next/server";
import nextConfig from "../next.config";
import { metadata as adminMetadata } from "@/app/admin/layout";
afterEach(() => vi.unstubAllEnvs());
it("keeps Admin private to crawlers and covers all staging responses", async () => {
  vi.stubEnv("APP_ORIGIN", "https://mappindo.com");
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  expect(adminMetadata.robots).toEqual({
    index: false,
    follow: false,
    noarchive: true,
  });
  const production = await nextConfig.headers!();
  expect(
    production.find((r) => r.source === "/admin/:path*")?.headers,
  ).toContainEqual({
    key: "X-Robots-Tag",
    value: "noindex, nofollow, noarchive",
  });
  expect(
    production
      .find((r) => r.source === "/(.*)")
      ?.headers.some((h) => h.key === "X-Robots-Tag"),
  ).toBe(false);
  vi.stubEnv("MAPPINDO_NOINDEX", "1");
  expect(
    (await nextConfig.headers!()).find((r) => r.source === "/(.*)")?.headers,
  ).toContainEqual({
    key: "X-Robots-Tag",
    value: "noindex, nofollow, noarchive",
  });
});
it("keeps exact public metadata and localhost support", () => {
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const m = siteMetadata();
  expect(siteTitle).toBe("Mappindo · Guías locales y planes por descubrir");
  expect(siteDescription).toBe(
    "Descubre guías locales y planes para vivir cada destino desde una perspectiva más cercana, auténtica y humana. Encuentra tu próxima historia en Mappindo.",
  );
  expect(new URL(String(m.metadataBase)).origin).toBe("http://localhost:3000");
  expect(m.robots).toEqual({ index: false, follow: false });
  expect(m.openGraph).toMatchObject({
    title: siteTitle,
    description: siteDescription,
  });
});
it("disables staging indexing in metadata, robots and response headers", () => {
  vi.stubEnv("APP_ORIGIN", "https://staging.example.test");
  vi.stubEnv("MAPPINDO_NOINDEX", "1");
  expect(siteMetadata().robots).toEqual({ index: false, follow: false });
  expect(robots().rules).toEqual({ userAgent: "*", disallow: "/" });
  const response = proxy(new NextRequest("https://staging.example.test/"));
  expect(response.headers.get("X-Robots-Tag")).toBe(
    "noindex, nofollow, noarchive",
  );
  expect(response.headers.get("Content-Security-Policy")).toContain(
    "frame-ancestors 'none'",
  );
});
