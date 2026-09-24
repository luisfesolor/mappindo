import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  user: vi.fn(),
  update: vi.fn(),
  tour: vi.fn(),
  sessions: vi.fn(),
  audit: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ admin: m.admin }));
vi.mock("@/lib/db", () => ({ db: () => ({ $transaction: m.transaction }) }));
import { DomainError } from "@/lib/errors";
import { moderate } from "@/modules/admin/moderation";
import { POST as plan } from "@/app/api/admin/plans/[id]/route";
import { POST as user } from "@/app/api/admin/users/[id]/route";
const reason = "Revisión de moderación manual";
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.admin.mockResolvedValue({ id: "admin" });
  m.user.mockResolvedValue({
    id: "target",
    roles: [{ role: "PROVIDER" }],
    suspendedAt: null,
  });
  m.tour.mockResolvedValue({ count: 1 });
  m.transaction.mockImplementation(async (callback) =>
    callback({
      user: { findUnique: m.user, update: m.update },
      tour: { updateMany: m.tour },
      session: { deleteMany: m.sessions },
      adminAction: { create: m.audit },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
it("withdraws only a published plan and audits without deleting data", async () => {
  await moderate("admin", "plans", "target", { action: "PAUSE", reason });
  expect(m.tour).toHaveBeenCalledExactlyOnceWith({
    where: { id: "target", status: "PUBLISHED", moderationBlockedAt: null },
    data: {
      status: "PAUSED",
      moderationBlockedAt: expect.any(Date),
      version: { increment: 1 },
    },
  });
  expect(m.audit).toHaveBeenCalledWith({
    data: {
      actorId: "admin",
      action: "PLAN_PAUSED",
      targetId: "target",
      note: reason,
    },
  });
});
it("rejects a stale withdrawal without an audit entry", async () => {
  m.tour.mockResolvedValue({ count: 0 });
  await expect(
    moderate("admin", "plans", "target", { action: "PAUSE", reason }),
  ).rejects.toMatchObject({ status: 409 });
  expect(m.audit).not.toHaveBeenCalled();
});
it.each(["SUSPEND", "REACTIVATE"] as const)(
  "%s preserves roles and scopes session removal",
  async (action) => {
    m.user.mockResolvedValue({
      roles: [{ role: "PROVIDER" }],
      suspendedAt: action === "REACTIVATE" ? new Date() : null,
    });
    await moderate("admin", "users", "target", { action, reason });
    expect(m.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: "target" },
      data: { suspendedAt: action === "SUSPEND" ? expect.any(Date) : null },
    });
    if (action === "SUSPEND")
      expect(m.sessions).toHaveBeenCalledExactlyOnceWith({
        where: { userId: "target" },
      });
    else expect(m.sessions).not.toHaveBeenCalled();
    expect(m.audit).toHaveBeenCalledTimes(1);
  },
);
it.each(["self", "admin", "already-suspended"])(
  "blocks unsafe moderation: %s",
  async (scenario) => {
    if (scenario === "admin")
      m.user.mockResolvedValue({
        roles: [{ role: "ADMIN" }],
        suspendedAt: null,
      });
    if (scenario === "already-suspended")
      m.user.mockResolvedValue({ roles: [], suspendedAt: new Date() });
    await expect(
      moderate("admin", "users", scenario === "self" ? "admin" : "target", {
        action: "SUSPEND",
        reason,
      }),
    ).rejects.toMatchObject({
      status: scenario === "already-suspended" ? 409 : 403,
    });
    expect(m.update).not.toHaveBeenCalled();
    expect(m.sessions).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  },
);
const request = (body: object, origin = "http://localhost:3000") =>
  new Request("http://localhost:3000/api/admin/users/target", {
    method: "POST",
    headers: { "Content-Type": "application/json", origin },
    body: JSON.stringify(body),
  });
const context = { params: Promise.resolve({ id: "target" }) };
it.each([401, 403])(
  "requires admin authorization on both moderation endpoints: %s",
  async (status) => {
    m.admin.mockRejectedValue(new DomainError("Acceso denegado", status));
    expect(
      (await plan(request({ action: "PAUSE", reason }), context)).status,
    ).toBe(status);
    expect(
      (await user(request({ action: "SUSPEND", reason }), context)).status,
    ).toBe(status);
    expect(m.transaction).not.toHaveBeenCalled();
  },
);
it("rejects foreign origins and missing reasons before mutation", async () => {
  expect(
    (
      await user(
        request({ action: "SUSPEND", reason }, "https://other.test"),
        context,
      )
    ).status,
  ).toBe(403);
  expect(
    (await user(request({ action: "SUSPEND", reason: " " }), context)).status,
  ).toBe(422);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("does not permit a user action against a plan", async () => {
  expect(
    (await plan(request({ action: "SUSPEND", reason }), context)).status,
  ).toBe(400);
  expect(m.transaction).not.toHaveBeenCalled();
});
it("unblocks only a moderated plan without publishing it", async () => {
  expect(
    (
      await plan(
        request({ action: "REPUBLISH", reason: "Republicación confirmada" }),
        context,
      )
    ).status,
  ).toBe(200);
  expect(m.tour).toHaveBeenCalledExactlyOnceWith({
    where: { id: "target", moderationBlockedAt: { not: null } },
    data: { moderationBlockedAt: null },
  });
  expect(m.audit).toHaveBeenCalledExactlyOnceWith({
    data: {
      actorId: "admin",
      action: "PLAN_UNBLOCKED",
      targetId: "target",
      note: "Republicación confirmada",
    },
  });
});
it("does not republish a draft, a published plan or a missing plan", async () => {
  m.tour.mockResolvedValue({ count: 0 });
  expect(
    (await plan(request({ action: "REPUBLISH", reason }), context)).status,
  ).toBe(409);
  expect(m.audit).not.toHaveBeenCalled();
});
it("republishing requires admin and cannot be used on a user", async () => {
  expect(
    (await user(request({ action: "REPUBLISH", reason }), context)).status,
  ).toBe(400);
  m.admin.mockRejectedValue(new DomainError("No autorizado", 403));
  expect(
    (await plan(request({ action: "REPUBLISH", reason }), context)).status,
  ).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
});
