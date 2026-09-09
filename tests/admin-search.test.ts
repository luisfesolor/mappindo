import { afterEach, beforeEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  users: vi.fn(),
  plans: vi.fn(),
  providers: vi.fn(),
  verifications: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ admin: m.admin }));
vi.mock("@/lib/db", () => ({
  db: () => ({
    user: { findMany: m.users },
    tour: { findMany: m.plans },
    providerProfile: { findMany: m.providers },
    providerVerification: { findMany: m.verifications },
  }),
}));
import { adminSearch } from "@/modules/admin/search";
beforeEach(() => {
  vi.resetAllMocks();
  m.admin.mockResolvedValue({ id: "admin" });
  m.users.mockResolvedValue([]);
  m.plans.mockResolvedValue([]);
  m.providers.mockResolvedValue([]);
  m.verifications.mockResolvedValue([]);
});
afterEach(() => vi.restoreAllMocks());
it("authorizes before searching any administrative data", async () => {
  m.admin.mockRejectedValue(new Error("Forbidden"));
  await expect(adminSearch("Luis")).rejects.toThrow("Forbidden");
  expect(m.users).not.toHaveBeenCalled();
  expect(m.plans).not.toHaveBeenCalled();
  expect(m.providers).not.toHaveBeenCalled();
});
it("avoids broad queries for empty or one-character input", async () => {
  for (const q of ["", "   ", " a "])
    expect(await adminSearch(q)).toEqual({
      users: [],
      plans: [],
      providers: [],
      verifications: [],
    });
  expect(m.users).not.toHaveBeenCalled();
  expect(m.plans).not.toHaveBeenCalled();
  expect(m.providers).not.toHaveBeenCalled();
});
it("searches name/email and separates bounded result groups without private fields", async () => {
  const users = [{ id: "u", name: "Ana", email: "ana@example.test" }];
  m.users.mockResolvedValue(users);
  const result = await adminSearch("  Ana  ");
  expect(result.users).toBe(users);
  expect(m.users).toHaveBeenCalledWith({
    where: {
      OR: [
        { name: { contains: "Ana", mode: "insensitive" } },
        { email: { contains: "Ana", mode: "insensitive" } },
      ],
    },
    select: {
      id: true,
      name: true,
      email: true,
      avatarPresetId: true,
      avatarMode: true,
      photoKey: true,
      image: true,
    },
    orderBy: [{ name: "asc" }, { id: "asc" }],
    take: 5,
  });
  expect(m.plans).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { name: { contains: "Ana", mode: "insensitive" } },
      take: 5,
    }),
  );
  expect(m.providers).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { displayName: { contains: "Ana", mode: "insensitive" } },
      take: 5,
    }),
  );
});
it("bounds the query length", async () => {
  await adminSearch("a".repeat(200));
  expect(m.plans).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { name: { contains: "a".repeat(100), mode: "insensitive" } },
    }),
  );
});

it("includes bounded verification results by person without document keys", async () => {
  await adminSearch("Ana");
  expect(m.verifications).toHaveBeenCalledWith(
    expect.objectContaining({
      take: 5,
      select: {
        id: true,
        kind: true,
        status: true,
        provider: { select: { displayName: true } },
      },
    }),
  );
});
