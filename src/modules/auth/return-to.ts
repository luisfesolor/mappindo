export const CREATE_PLAN_PATH = "/provider/experiences/new";
const allowed = new Set([
  CREATE_PLAN_PATH,
  "/provider",
  "/profile",
  "/saved",
  "/bookings",
  "/provider/bookings",
]);
export function safeReturnTo(value: unknown, fallback = "/") {
  return typeof value === "string" &&
    (allowed.has(value) ||
      /^\/experiences\/[a-z0-9-]+\/[a-z0-9-]+(?:#reservar)?$/.test(value) ||
      /^\/bookings\/[a-zA-Z0-9-]+$/.test(value) ||
      /^\/provider\/experiences\/[a-zA-Z0-9-]+\/departures$/.test(value))
    ? value
    : fallback;
}
export function loginPath(returnTo: string) {
  return "/login?returnTo=" + encodeURIComponent(safeReturnTo(returnTo));
}
