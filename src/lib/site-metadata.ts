import type { Metadata } from "next";
import { siteIndexingAllowed } from "./site-indexing";
export const siteTitle = "Mappindo · Guías locales y planes por descubrir";
export const siteDescription =
  "Descubre guías locales y planes para vivir cada destino desde una perspectiva más cercana, auténtica y humana. Encuentra tu próxima historia en Mappindo.";
export function siteMetadata(): Metadata {
  const base = new URL(process.env.APP_ORIGIN || "http://localhost:3000");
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
    },
    twitter: {
      card: "summary",
      title: siteTitle,
      description: siteDescription,
    },
  };
}

export function publicMetadata(title: string, description: string, path: string, image?: string): Metadata {
  const url = new URL(path, process.env.APP_ORIGIN || "http://localhost:3000").toString();
  return {
    title, description, alternates: { canonical: url },
    robots: { index: siteIndexingAllowed(), follow: siteIndexingAllowed() },
    openGraph: { title, description, url, siteName: "Mappindo", locale: "es_CO", type: "website", ...(image ? { images: [{ url: image, alt: title }] } : {}) },
    twitter: { title, description, card: image ? "summary_large_image" : "summary", ...(image ? { images: [image] } : {}) },
  };
}
