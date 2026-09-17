import type { MetadataRoute } from "next";
export const dynamic = "force-dynamic";
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      ...(process.env.MAPPINDO_NOINDEX === "1"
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
            ],
          }),
    },
  };
}
