import type { NextConfig } from "next";
import { developmentOrigins } from "./src/lib/development-origins";
import { siteIndexingAllowed } from "./src/lib/site-indexing";
const publicImageOrigin = process.env.S3_PUBLIC_ORIGIN?.trim();
const remotePatterns: NonNullable<
  NonNullable<NextConfig["images"]>["remotePatterns"]
> = [];
if (publicImageOrigin) {
  const origin = new URL(publicImageOrigin);
  if (
    !["https:", "http:"].includes(origin.protocol) ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    origin.hostname.includes("*")
  )
    throw new Error(
      "S3_PUBLIC_ORIGIN debe ser una URL pública HTTP(S) sin credenciales ni parámetros.",
    );
  remotePatterns.push({
    protocol: origin.protocol === "https:" ? "https" : "http",
    hostname: origin.hostname,
    port: origin.port,
    pathname: origin.pathname.replace(/\/+$/, "") + "/**",
    search: "",
  });
}
const config: NextConfig = {
  devIndicators: false,
  logging: {
    incomingRequests: {
      // Better Auth verification/reset URLs and the reset page contain secrets.
      ignore: [
        /^\/api\/auth\/(?:verify-email|reset-password)(?:[/?]|$)/,
        /^\/reset-password(?:[/?]|$)/,
      ],
    },
  },
  allowedDevOrigins: developmentOrigins().map((origin) => new URL(origin).hostname),
  outputFileTracingIncludes: {
    "/*": ["./public/brand/logo-email.png"],
    "/api/maps/worker/*": [
      "./node_modules/maplibre-gl/dist/maplibre-gl-worker.mjs",
      "./node_modules/maplibre-gl/dist/maplibre-gl-shared.mjs",
    ],
  },
  images: { remotePatterns },
  output: "standalone",
  poweredByHeader: false,
  experimental: { serverActions: { bodySizeLimit: "1mb" } },
  async headers() {
    return [
      {
        source: "/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/api/admin/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
        ],
      },
      {
        source: "/(.*)",
        headers: [
          ...(!siteIndexingAllowed()
            ? [{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" }]
            : []),
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=()",
          },
        ],
      },
    ];
  },
};
export default config;
