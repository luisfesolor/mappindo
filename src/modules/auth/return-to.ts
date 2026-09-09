export const CREATE_PLAN_PATH = "/provider/experiences/new";
const allowed = new Set([CREATE_PLAN_PATH, "/provider", "/profile", "/saved"]);
export function safeReturnTo(value: unknown, fallback = "/") {
  return typeof value === "string" && allowed.has(value) ? value : fallback;
}
export function loginPath(returnTo: string) {
  return "/login?returnTo=" + encodeURIComponent(safeReturnTo(returnTo));
}
