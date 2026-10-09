import type { MetadataRoute } from "next";
import { siteIndexingAllowed } from "@/lib/site-indexing";
import { publicSiteUrl } from "@/lib/site-metadata";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      ...(!siteIndexingAllowed()
        ? { disallow: "/" }
        : {
            // Crawlers must be able to read noindex on private HTML routes.
            // Authentication and authorization protect their data independently.
            allow: ["/", "/api/maps/worker/"],
            disallow: ["/api/"],
          }),
    },
    ...(siteIndexingAllowed() ? { sitemap: publicSiteUrl("/sitemap.xml") } : {}),
  };
}
