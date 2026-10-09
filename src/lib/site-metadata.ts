import type { Metadata } from "next";
import { siteIndexingAllowed } from "./site-indexing";
// Public identity is independent of the host running QA, previews or staging.
// APP_ORIGIN remains the runtime authority for whether indexing is permitted.
export const publicSiteOrigin = "https://mappindo.com";
export function publicSiteUrl(path: string): string {
  const location = new URL(path, publicSiteOrigin);
  const canonical = new URL(publicSiteOrigin);
  canonical.pathname = location.pathname;
  canonical.search = location.search;
  return canonical.toString();
}

const defaultSocialImage = {
  url: publicSiteUrl("/brand/social-card.png"),
  width: 1200,
  height: 630,
  alt: "Mappindo",
};

export function publicSocialImageUrl(image?: string | null) {
  if (image) {
    try {
      const url = new URL(image, publicSiteOrigin);
      if (url.protocol === "https:" && !url.username && !url.password &&
        !["localhost", "127.0.0.1", "[::1]", "staging.mappindo.com"].includes(url.hostname) &&
        !url.hostname.endsWith(".test") && !url.hostname.endsWith(".localhost")) {
        return url.toString();
      }
    } catch { /* Invalid or private media uses the original brand asset. */ }
  }
  return undefined;
}
export const siteTitle = "Mappindo · Guías locales y planes por descubrir";
export const siteDescription =
  "Descubre guías locales y planes para vivir cada destino desde una perspectiva más cercana, auténtica y humana. Encuentra tu próxima historia en Mappindo.";
export function siteMetadata(): Metadata {
  const base = new URL(publicSiteOrigin);
  const index = siteIndexingAllowed();
  return {
    metadataBase: base,
    title: { default: siteTitle, template: "%s · Mappindo" },
    description: siteDescription,
    robots: { index, follow: index },
    openGraph: {
      title: siteTitle,
      description: siteDescription,
      siteName: "Mappindo",
      locale: "es_CO",
      type: "website",
      images: [defaultSocialImage],
    },
    twitter: {
      card: "summary_large_image",
      title: siteTitle,
      description: siteDescription,
      images: [defaultSocialImage.url],
    },
  };
}

export function publicMetadata(title: string, description: string, path: string, image?: string): Metadata {
  const url = publicSiteUrl(path);
  const cover = publicSocialImageUrl(image);
  const index = siteIndexingAllowed();
  return {
    title, description, alternates: { canonical: url },
    robots: { index, follow: index },
    openGraph: { title, description, url, siteName: "Mappindo", locale: "es_CO", type: "website", images: cover ? [{ url: cover, alt: title }] : [defaultSocialImage] },
    twitter: { title, description, card: "summary_large_image", images: [cover || defaultSocialImage.url] },
  };
}
