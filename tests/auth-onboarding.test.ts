import { expect, it } from "vitest";
import { onboardingPath, verificationCallback } from "@/modules/auth/onboarding";

it.each(["/provider/experiences/new", "/experiences/bogota/plan#reservar", "/profile", "/bookings/booking-test"])("preserves the permitted intent %s through verification", returnTo => {
  const welcome = new URL(onboardingPath(returnTo), "https://mappindo.test");
  const callback = new URL(verificationCallback(returnTo), "https://mappindo.test");
  expect(welcome.pathname).toBe("/welcome");
  expect(callback.pathname).toBe("/email-verified");
  expect(welcome.searchParams.get("returnTo")).toBe(returnTo);
  expect(callback.searchParams.get("returnTo")).toBe(returnTo);
  expect([...callback.searchParams.keys()]).toEqual(["returnTo"]);
});

it.each([undefined, "https://evil.test", "//evil.test", "/\\evil.test", "/profile?email=person@example.test", "/admin", "javascript:alert(1)"])("uses the profile for unsafe returnTo %s", value => {
  expect(onboardingPath(value)).toBe("/welcome?returnTo=%2Fprofile");
  expect(verificationCallback(value)).toBe("/email-verified?returnTo=%2Fprofile");
});
