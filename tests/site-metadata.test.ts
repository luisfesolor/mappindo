import { afterEach, expect, it, vi } from "vitest";
import { readFileSync } from "node:fs";
import { publicMetadata, publicSiteUrl, siteMetadata, siteTitle, siteDescription } from "@/lib/site-metadata";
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
it("keeps the public identity canonical while localhost remains noindex", () => {
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const m = siteMetadata();
  expect(siteTitle).toBe("Mappindo · Guías locales y planes por descubrir");
  expect(siteDescription).toBe(
    "Descubre guías locales y planes para vivir cada destino desde una perspectiva más cercana, auténtica y humana. Encuentra tu próxima historia en Mappindo.",
  );
  expect(new URL(String(m.metadataBase)).origin).toBe("https://mappindo.com");
  expect(m.robots).toEqual({ index: false, follow: false });
  expect(m.openGraph).toMatchObject({
    title: siteTitle,
    description: siteDescription,
  });
});
it.each([undefined, "not a URL", "http://localhost:3000", "https://staging.mappindo.com", "https://www.mappindo.com"])("never inherits %s into canonical or social URLs", (origin) => {
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  const metadata = publicMetadata("Guías locales", "Guías y anfitriones con experiencias publicadas", "/hosts?page=2#results");
  expect(metadata.alternates?.canonical).toBe("https://mappindo.com/hosts?page=2");
  expect(metadata.openGraph).toMatchObject({ url: "https://mappindo.com/hosts?page=2", images: [{ url: "https://mappindo.com/brand/social-card.png", width: 1200, height: 630, alt: "Mappindo" }] });
  expect(metadata.twitter).toMatchObject({ card: "summary_large_image", images: ["https://mappindo.com/brand/social-card.png"] });
  expect(String(siteMetadata().metadataBase)).toBe("https://mappindo.com/");
});
it("removes an alternate deployment origin and fragment without changing the public route or pagination", () => {
  expect(publicSiteUrl("https://staging.mappindo.com/hosts?page=3#results")).toBe("https://mappindo.com/hosts?page=3");
  expect(publicSiteUrl("//preview.example.test/experiences/bogota/plan")).toBe("https://mappindo.com/experiences/bogota/plan");
  expect(publicSiteUrl("/hosts?utm_source=newsletter")).toBe("https://mappindo.com/hosts?utm_source=newsletter");
});
it.each([undefined, "javascript:alert(1)", "http://localhost:3000/upload.png", "https://staging.mappindo.com/upload.png", "https://user:password@cdn.mappindo.com/cover.jpg"])("uses the approved brand asset for missing or unusable social image %s", (image) => {
  const metadata = publicMetadata("Experiencia", "Descripción", "/experiences/bogota/plan", image);
  expect(metadata.openGraph).toMatchObject({ images: [{ url: "https://mappindo.com/brand/social-card.png", width: 1200, height: 630 }] });
  expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
});
it.each(["/travel/cartagena.webp", "https://cdn.mappindo.com/cover.jpg"])("uses an absolute social image when the experience has an HTTPS cover: %s", (image) => {
  const metadata = publicMetadata("Experiencia", "Descripción", "/experiences/bogota/plan", image);
  expect(metadata.openGraph).toMatchObject({ images: [{ url: new URL(image, "https://mappindo.com").toString(), alt: "Experiencia" }] });
  expect(metadata.twitter).toMatchObject({ card: "summary_large_image" });
});
it("lets production crawlers read private-page noindex and rendering assets, without crawling API data", () => {
  vi.stubEnv("APP_ORIGIN", "https://www.mappindo.com");
  vi.stubEnv("MAPPINDO_NOINDEX", "0");
  expect(robots()).toEqual({
    rules: { userAgent: "*", allow: ["/", "/api/maps/worker/"], disallow: ["/api/"] },
    sitemap: "https://mappindo.com/sitemap.xml",
  });
});
it("ships the social fallback PNG with the dimensions declared in metadata", () => {
  const image = readFileSync(new URL("../public/brand/social-card.png", import.meta.url));
  expect(image.subarray(0, 8).toString("hex")).toBe("89504e470d0a1a0a");
  expect(image.readUInt32BE(16)).toBe(1200);
  expect(image.readUInt32BE(20)).toBe(630);
  expect(siteMetadata().openGraph).toMatchObject({ images: [{ url: "https://mappindo.com/brand/social-card.png", width: image.readUInt32BE(16), height: image.readUInt32BE(20) }] });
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
