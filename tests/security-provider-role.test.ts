import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  transaction: vi.fn(),
  limitActor: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ actor: mocks.actor }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: mocks.limitActor }));
vi.mock("@/lib/db", () => ({ db: () => ({ $transaction: mocks.transaction }) }));

import { POST } from "@/app/api/provider/route";

const profile = {
  displayName: "Guía de prueba",
  city: "Bogotá",
  bio: "Perfil sintético",
  type: "LOCAL_HOST" as const,
  languages: ["es"],
};

let storedProfile: { id: string; type: string } | null;
let providerRole: boolean;
const request = () =>
  new Request("http://localhost:3000/api/provider", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
    },
    body: JSON.stringify(profile),
  });

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  storedProfile = null;
  providerRole = false;
  mocks.actor.mockImplementation(async () => ({
    id: "synthetic-owner",
    provider: storedProfile,
    // Simulates a session snapshot taken before an administrative revocation.
    roles: [{ role: "PROVIDER" }],
  }));
  mocks.transaction.mockImplementation(async (callback) =>
    callback({
      $queryRaw: vi.fn().mockResolvedValue([{ id: "synthetic-owner" }]),
      user: {
        findUnique: vi.fn().mockImplementation(async () => ({
          id: "synthetic-owner",
          emailVerified: true,
          suspendedAt: null,
          provider: storedProfile,
          roles: providerRole ? [{ role: "PROVIDER" }] : [],
        })),
      },
      userRole: {
        upsert: vi.fn().mockImplementation(async () => {
          providerRole = true;
        }),
        create: vi.fn().mockImplementation(async () => {
          providerRole = true;
        }),
      },
      platformSettings: {
        findUnique: vi.fn().mockResolvedValue({ localHostOnboardingEnabled: true, professionalGuideOnboardingEnabled: true }),
      },
      providerProfile: {
        upsert: vi.fn().mockImplementation(async () => {
          storedProfile = { id: "synthetic-profile", type: profile.type };
          return storedProfile;
        }),
        create: vi.fn().mockImplementation(async () => {
          storedProfile = { id: "synthetic-profile", type: profile.type };
          return storedProfile;
        }),
        update: vi.fn().mockResolvedValue({ id: "synthetic-profile" }),
      },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());

it("allows initial enrollment and an authorized profile edit", async () => {
  expect((await POST(request())).status).toBe(200);
  expect(providerRole).toBe(true);
  expect((await POST(request())).status).toBe(200);
});

it("does not restore a revoked role through profile edits or retries", async () => {
  storedProfile = { id: "synthetic-profile", type: profile.type };
  providerRole = false;
  expect((await POST(request())).status).toBe(403);
  expect((await POST(request())).status).toBe(403);
  expect(providerRole).toBe(false);
  providerRole = true; // Only the separate administrative flow restores this role.
  expect((await POST(request())).status).toBe(200);
});
