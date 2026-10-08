import type { MetadataRoute } from "next";
import { siteIndexingAllowed } from "@/lib/site-indexing";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      ...(!siteIndexingAllowed()
        ? { disallow: "/" }
        : {
            allow: "/",
            disallow: [
              "/admin",
              "/api/",
              "/provider",
              "/account",
              "/bookings",
              "/saved",
              "/profile",
              "/login",
              "/register",
              "/forgot-password",
              "/reset-password",
              "/welcome",
              "/email-verified",
              "/become-provider",
            ],
          }),
    },
    ...(siteIndexingAllowed() ? { sitemap: new URL("/sitemap.xml", process.env.APP_ORIGIN).toString() } : {}),
  };
}
