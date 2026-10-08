import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteIndexingAllowed } from "@/lib/site-indexing";
import { legalDocuments, legalKey } from "@/modules/legal/constants";

export const dynamic = "force-dynamic";
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  if (!siteIndexingAllowed()) return [];
  const origin = process.env.APP_ORIGIN!;
  const visible = { status: "PUBLISHED" as const, moderationBlockedAt: null };
  const [plans, hosts, legal] = await Promise.all([
    db().tour.findMany({ where: { ...visible, provider: { user: { suspendedAt: null } } }, select: { citySlug: true, slug: true, updatedAt: true }, orderBy: { id: "asc" }, take: 45000 }),
    db().providerProfile.findMany({ where: { user: { suspendedAt: null }, tours: { some: visible } }, select: { id: true, updatedAt: true }, orderBy: { id: "asc" }, take: 4000 }),
    db().legalDocumentVersion.findMany({ where: { status: "PUBLISHED" }, select: { documentKey: true, publishedAt: true } }),
  ]);
  return [
    ...["/", "/hosts", "/contacto"].map(path => ({ url: new URL(path, origin).toString() })),
    ...plans.map(p => ({ url: new URL(`/experiences/${encodeURIComponent(p.citySlug)}/${encodeURIComponent(p.slug)}`, origin).toString(), lastModified: p.updatedAt })),
    ...hosts.map(p => ({ url: new URL(`/hosts/${encodeURIComponent(p.id)}`, origin).toString(), lastModified: p.updatedAt })),
    ...legal.flatMap(v => { const key = legalKey(v.documentKey); return key ? [{ url: new URL(legalDocuments[key].path, origin).toString(), ...(v.publishedAt ? { lastModified: v.publishedAt } : {}) }] : []; }),
  ];
}
