import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteIndexingAllowed } from "@/lib/site-indexing";
import { publicSiteUrl } from "@/lib/site-metadata";
import { legalDocuments, legalKey } from "@/modules/legal/constants";
import { publicCatalogCities } from "@/modules/tours/city-catalog";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteIndexingAllowed()) return [];
  const visible = { status: "PUBLISHED" as const, moderationBlockedAt: null };
  const [plans, hosts, legal, cities] = await Promise.all([
    db().tour.findMany({ where: { ...visible, provider: { user: { suspendedAt: null } } }, select: { citySlug: true, slug: true, updatedAt: true }, orderBy: { id: "asc" }, take: 45000 }),
    db().providerProfile.findMany({ where: { user: { suspendedAt: null }, tours: { some: visible } }, select: { id: true }, orderBy: { id: "asc" }, take: 4000 }),
    db().legalDocumentVersion.findMany({ where: { status: "PUBLISHED" }, select: { documentKey: true, publishedAt: true } }),
    publicCatalogCities(),
  ]);
  return [
    ...["/", "/hosts", "/contacto"].map(path => ({ url: publicSiteUrl(path) })),
    ...cities.map(city => ({ url: publicSiteUrl(`/experiences/${encodeURIComponent(city.slug)}`), lastModified: city.updatedAt })),
    ...plans.map(p => ({ url: publicSiteUrl(`/experiences/${encodeURIComponent(p.citySlug)}/${encodeURIComponent(p.slug)}`), lastModified: p.updatedAt })),
    // Profile HTML also changes with reviews and plans, beyond profile.updatedAt.
    // Omit lastModified until all those signals can be represented accurately.
    ...hosts.map(p => ({ url: publicSiteUrl(`/hosts/${encodeURIComponent(p.id)}`) })),
    ...legal.flatMap(v => { const key = legalKey(v.documentKey); return key ? [{ url: publicSiteUrl(legalDocuments[key].path), ...(v.publishedAt ? { lastModified: v.publishedAt } : {}) }] : []; }),
  ];
}
