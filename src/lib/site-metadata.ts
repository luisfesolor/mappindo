import type { Metadata } from "next";
export const siteTitle = "Mappindo · Guías locales y planes por descubrir";
export const siteDescription =
  "Descubre guías locales y planes para vivir cada destino desde una perspectiva más cercana, auténtica y humana. Encuentra tu próxima historia en Mappindo.";
export function siteMetadata(): Metadata {
  const base = new URL(process.env.APP_ORIGIN || "http://localhost:3000");
  const index = process.env.MAPPINDO_NOINDEX !== "1";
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
