import { beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ session: vi.fn(), user: vi.fn(), settings: vi.fn() }));
vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));
vi.mock("@/modules/auth/auth", () => ({ auth: () => ({ api: { getSession: mock.session } }) }));
vi.mock("@/lib/client-identity", () => ({ trustedAuthHeaders: (value: Headers) => value }));
vi.mock("@/lib/db", () => ({ db: () => ({ user: { findUnique: mock.user } }) }));
vi.mock("@/modules/platform/operations", () => ({ readOperationalSettings: mock.settings }));

import { GET } from "@/app/api/create-plan-entry/route";

const traveler = { suspendedAt: null, emailVerified: true, provider: null, roles: [{ role: "USER" }] };
beforeEach(() => {
  vi.clearAllMocks();
  mock.session.mockResolvedValue({ user: { id: "qa-traveler" } });
  mock.user.mockResolvedValue(traveler);
  mock.settings.mockResolvedValue({ localHostOnboardingEnabled: true, professionalGuideOnboardingEnabled: false });
});

it("does not expose onboarding to a guest or an unverified account", async () => {
  mock.session.mockResolvedValueOnce(null);
  expect(await (await GET()).json()).toEqual({ state: "guest" });
  expect(mock.user).not.toHaveBeenCalled();
  mock.user.mockResolvedValueOnce({ ...traveler, emailVerified: false });
  expect(await (await GET()).json()).toEqual({ state: "verify" });
  expect(mock.settings).not.toHaveBeenCalled();
});

it("keeps suspended and role-inconsistent accounts out of creator entry", async () => {
  mock.user.mockResolvedValueOnce({ ...traveler, suspendedAt: new Date() });
  expect(await (await GET()).json()).toEqual({ state: "blocked" });
  mock.user.mockResolvedValueOnce({ ...traveler, provider: { id: "qa-provider" } });
  expect(await (await GET()).json()).toEqual({ state: "blocked" });
});

it("allows an existing provider and restricts new profile types to current operations", async () => {
  mock.user.mockResolvedValueOnce({ ...traveler, provider: { id: "qa-provider" }, roles: [{ role: "PROVIDER" }] });
  expect(await (await GET()).json()).toEqual({ state: "provider" });
  expect(await (await GET()).json()).toEqual({ state: "onboarding", availableTypes: ["LOCAL_HOST"] });
  mock.settings.mockResolvedValueOnce({ localHostOnboardingEnabled: false, professionalGuideOnboardingEnabled: false });
  expect(await (await GET()).json()).toEqual({ state: "onboarding", availableTypes: [] });
});
