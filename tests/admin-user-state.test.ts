import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  user: vi.fn(),
  count: vi.fn(),
  roleCreate: vi.fn(),
  roleDelete: vi.fn(),
  profileUpdate: vi.fn(),
  verification: vi.fn(),
  pause: vi.fn(),
  audit: vi.fn(),
  transaction: vi.fn(),
  lock: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ admin: m.admin }));
vi.mock("@/lib/db", () => ({ db: () => ({ $transaction: m.transaction }) }));
import { changeUserState, userStateInput } from "@/modules/admin/user-state";
import { POST } from "@/app/api/admin/users/[id]/state/route";
import { DomainError } from "@/lib/errors";
const fixture = () => ({
  id: "target",
  roles: [{ role: "USER" }, { role: "PROVIDER" }],
  provider: {
    id: "profile",
    type: "LOCAL_HOST",
    verifications: [
      {
        id: "identity",
        kind: "IDENTITY",
        status: "APPROVED",
        _count: { documents: 1 },
      },
      {
        id: "professional",
        kind: "PROFESSIONAL",
        status: "REJECTED",
        _count: { documents: 2 },
      },
    ],
  },
});
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.admin.mockResolvedValue({ id: "admin" });
  m.user.mockResolvedValue(fixture());
  m.count.mockResolvedValue(1);
  m.transaction.mockImplementation(async (cb) =>
    cb({
      $queryRaw: m.lock,
      user: { findUnique: m.user, count: m.count },
      userRole: { create: m.roleCreate, delete: m.roleDelete },
      providerProfile: { update: m.profileUpdate },
      providerVerification: { upsert: m.verification },
      tour: { updateMany: m.pause },
      adminAction: { create: m.audit },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
it.each(["LOCAL_HOST", "PROFESSIONAL_GUIDE"] as const)(
  "changes creator type from %s preserving existing verification history",
  async (from) => {
    const u = fixture();
    u.provider.type = from;
    m.user.mockResolvedValue(u);
    const to = from === "LOCAL_HOST" ? "PROFESSIONAL_GUIDE" : "LOCAL_HOST";
    await changeUserState("admin", "target", {
      operation: "TYPE",
      type: to,
      expected: from,
      reason: "",
    });
    expect(m.profileUpdate).toHaveBeenCalledExactlyOnceWith({
      where: { id: "profile" },
      data: { type: to },
    });
    if (to === "PROFESSIONAL_GUIDE") {
      expect(m.verification).toHaveBeenCalledWith(
        expect.objectContaining({ update: {} }),
      );
      expect(m.pause).toHaveBeenCalledTimes(1);
    } else {
      expect(m.verification).not.toHaveBeenCalled();
      expect(m.pause).not.toHaveBeenCalled();
    }
    expect(m.audit).toHaveBeenCalledTimes(1);
  },
);
it.each(["IDENTITY", "PROFESSIONAL"] as const)(
  "changes %s status without replacing documents",
  async (kind) => {
    const u = fixture();
    u.provider.type = "PROFESSIONAL_GUIDE";
    m.user.mockResolvedValue(u);
    const before = kind === "IDENTITY" ? "APPROVED" : "REJECTED";
    await changeUserState("admin", "target", {
      operation: "VERIFICATION",
      kind,
      status: "PENDING",
      expected: before,
      reason: "Revisión adicional",
    });
    const update = m.verification.mock.calls[0][0];
    expect(update.where.providerId_kind).toEqual({
      providerId: "profile",
      kind,
    });
    expect(update.update).toEqual({
      status: "PENDING",
      reviewedAt: expect.any(Date),
      reviewedById: "admin",
    });
    if (kind === "IDENTITY") {
      expect(m.pause).toHaveBeenCalledWith({
        where: { providerId: "profile", status: "PUBLISHED" },
        data: { status: "PAUSED", version: { increment: 1 } },
      });
    } else {
      expect(m.pause).toHaveBeenCalledWith({
        where: { providerId: "profile", status: "PUBLISHED" },
        data: { status: "PAUSED", version: { increment: 1 } },
      });
    }
    expect(m.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({
        actorId: "admin",
        targetId: "target",
        action: "USER_VERIFICATION_CHANGED",
        note: expect.stringContaining(before),
      }),
    });
  },
);
it("requires rejection reason and records it without replacing the old internal note", async () => {
  const input = {
    operation: "VERIFICATION" as const,
    kind: "IDENTITY" as const,
    status: "REJECTED" as const,
    expected: "APPROVED",
    reason: "",
  };
  await expect(changeUserState("admin", "target", input)).rejects.toMatchObject(
    { status: 422 },
  );
  expect(m.verification).not.toHaveBeenCalled();
  await changeUserState("admin", "target", {
    ...input,
    reason: "Documento no legible",
  });
  expect(m.verification).toHaveBeenCalledWith(
    expect.objectContaining({
      update: expect.objectContaining({
        publicFeedback: "Documento no legible",
      }),
    }),
  );
});
it("cannot self-review", async () => {
  await expect(
    changeUserState("target", "target", {
      operation: "VERIFICATION",
      kind: "IDENTITY",
      status: "REJECTED",
      expected: "APPROVED",
      reason: "Revisar otra vez",
    }),
  ).rejects.toMatchObject({ status: 403 });
  expect(m.verification).not.toHaveBeenCalled();
});
it("rejects professional edits for a local host", async () => {
  await expect(
    changeUserState("admin", "target", {
      operation: "VERIFICATION",
      kind: "PROFESSIONAL",
      status: "APPROVED",
      expected: "REJECTED",
      reason: "",
    }),
  ).rejects.toMatchObject({ status: 409 });
  expect(m.verification).not.toHaveBeenCalled();
});
it("requires documents to approve and never republishes automatically", async () => {
  const u = fixture();
  u.provider.verifications[0].status = "PENDING";
  u.provider.verifications[0]._count.documents = 0;
  m.user.mockResolvedValue(u);
  const input = {
    operation: "VERIFICATION" as const,
    kind: "IDENTITY" as const,
    status: "APPROVED" as const,
    expected: "PENDING",
    reason: "",
  };
  await expect(changeUserState("admin", "target", input)).rejects.toMatchObject(
    { status: 409 },
  );
  u.provider.verifications[0]._count.documents = 1;
  await changeUserState("admin", "target", input);
  expect(m.pause).not.toHaveBeenCalled();
});
it("rejects stale states and missing targets", async () => {
  await expect(
    changeUserState("admin", "target", {
      operation: "TYPE",
      type: "PROFESSIONAL_GUIDE",
      expected: "PROFESSIONAL_GUIDE",
      reason: "",
    }),
  ).rejects.toMatchObject({ status: 409 });
  m.user.mockResolvedValue(null);
  await expect(
    changeUserState("admin", "missing", {
      operation: "TYPE",
      type: "PROFESSIONAL_GUIDE",
      expected: "LOCAL_HOST",
      reason: "",
    }),
  ).rejects.toMatchObject({ status: 404 });
  expect(m.profileUpdate).not.toHaveBeenCalled();
});
it("removes only PROVIDER, preserving USER and profile while pausing published plans", async () => {
  await changeUserState("admin", "target", {
    operation: "ROLE",
    role: "PROVIDER",
    enabled: false,
    expected: "true",
    reason: "Revocación manual",
  });
  expect(m.roleDelete).toHaveBeenCalledExactlyOnceWith({
    where: { userId_role: { userId: "target", role: "PROVIDER" } },
  });
  expect(m.profileUpdate).not.toHaveBeenCalled();
  expect(m.pause).toHaveBeenCalledTimes(1);
});
it("grants ADMIN without changing other roles", async () => {
  await changeUserState("admin", "target", {
    operation: "ROLE",
    role: "ADMIN",
    enabled: true,
    expected: "false",
    reason: "",
  });
  expect(m.roleCreate).toHaveBeenCalledExactlyOnceWith({
    data: { userId: "target", role: "ADMIN" },
  });
  expect(m.roleDelete).not.toHaveBeenCalled();
});
it.each(["self", "last"])("protects %s administrator", async (scenario) => {
  const u = fixture();
  u.roles.push({ role: "ADMIN" });
  m.user.mockResolvedValue(u);
  m.count.mockResolvedValue(0);
  await expect(
    changeUserState(scenario === "self" ? "target" : "admin", "target", {
      operation: "ROLE",
      role: "ADMIN",
      enabled: false,
      expected: "true",
      reason: "Revocación manual",
    }),
  ).rejects.toMatchObject({ status: scenario === "self" ? 403 : 409 });
  expect(m.roleDelete).not.toHaveBeenCalled();
});
it("does not permit changing USER or unknown verification kinds", () => {
  expect(
    userStateInput.safeParse({
      operation: "ROLE",
      role: "USER",
      enabled: false,
      expected: "true",
    }).success,
  ).toBe(false);
  expect(
    userStateInput.safeParse({
      operation: "VERIFICATION",
      kind: "OTHER",
      status: "APPROVED",
      expected: "PENDING",
    }).success,
  ).toBe(false);
});
it.each([401, 403])("protects state endpoint: %s", async (status) => {
  m.admin.mockRejectedValue(new DomainError("Acceso denegado", status));
  const response = await POST(
    new Request("http://localhost:3000/api/admin/users/target/state", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        operation: "TYPE",
        type: "PROFESSIONAL_GUIDE",
        expected: "LOCAL_HOST",
      }),
    }),
    { params: Promise.resolve({ id: "target" }) },
  );
  expect(response.status).toBe(status);
  expect(m.transaction).not.toHaveBeenCalled();
});

it("revokes another administrator only with an active replacement and audits the change", async () => {
  const u = fixture();
  u.roles.push({ role: "ADMIN" });
  m.user.mockResolvedValue(u);
  m.count.mockResolvedValue(1);
  await changeUserState("admin", "target", {
    operation: "ROLE",
    role: "ADMIN",
    enabled: false,
    expected: "true",
    reason: "Cambio autorizado",
  });
  expect(m.roleDelete).toHaveBeenCalledExactlyOnceWith({
    where: { userId_role: { userId: "target", role: "ADMIN" } },
  });
  expect(m.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({
      action: "USER_ROLE_CHANGED",
      actorId: "admin",
      targetId: "target",
      note: expect.stringContaining('"after":"false"'),
    }),
  });
});
