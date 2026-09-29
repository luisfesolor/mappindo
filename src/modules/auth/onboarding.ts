import { safeReturnTo } from "./return-to";

/** Public navigation only. No email, user ID or authentication state goes in a URL. */
export function onboardingPath(returnTo: unknown, route = "/welcome") {
  return `${route}?returnTo=${encodeURIComponent(safeReturnTo(returnTo, "/profile"))}`;
}

export function verificationCallback(returnTo: unknown) {
  return onboardingPath(returnTo, "/email-verified");
}

export const VERIFICATION_COOLDOWN_SECONDS = 60;
