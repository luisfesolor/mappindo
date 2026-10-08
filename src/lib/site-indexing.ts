/** Only the public production host may be indexed; the explicit flag still wins. */
export function isPublicProductionHost() {
  try {
    const origin = new URL(process.env.APP_ORIGIN || "http://localhost:3000");
    return origin.protocol === "https:" && ["mappindo.com", "www.mappindo.com"].includes(origin.hostname);
  } catch { return false; }
}
export function siteIndexingAllowed() {
  return process.env.MAPPINDO_NOINDEX !== "1" && isPublicProductionHost();
}
