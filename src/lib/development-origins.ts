/** Exact origins only; never expand trust in production. */
export function developmentOrigins(
  environment = process.env.NODE_ENV,
  value = process.env.MAPPINDO_DEV_ORIGINS,
) {
  if (environment !== "development" && environment !== "test") return [];
  return [
    ...new Set(
      (value ?? "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean)
        .map((item) => {
          const url = new URL(item);
          if (
            !["http:", "https:"].includes(url.protocol) ||
            url.username ||
            url.password ||
            url.pathname !== "/" ||
            url.search ||
            url.hash ||
            url.hostname.includes("*")
          ) {
            throw new Error(
              "MAPPINDO_DEV_ORIGINS requires exact HTTP(S) origins without paths or wildcards.",
            );
          }
          return url.origin;
        }),
    ),
  ];
}

export function trustedAppOrigins() {
  return [process.env.APP_ORIGIN, ...developmentOrigins()].filter(
    (origin): origin is string => Boolean(origin),
  );
}
