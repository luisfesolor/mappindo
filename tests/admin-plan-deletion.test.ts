import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  find: vi.fn(),
  bookings: vi.fn(),
  reserved: vi.fn(),
  departures: vi.fn(),
  uploads: vi.fn(),
  remove: vi.fn(),
  audit: vi.fn(),
  transaction: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ admin: m.admin }));
vi.mock("@/lib/db", () => ({ db: () => ({ $transaction: m.transaction }) }));
import { DELETE } from "@/app/api/admin/plans/[id]/route";
import { DomainError } from "@/lib/errors";
const req = (
  body: object = { confirmed: true, reason: "Plan de prueba descartado" },
  origin = "http://localhost:3000",
) =>
  new Request("http://localhost:3000/api/admin/plans/plan", {
    method: "DELETE",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
const context = { params: Promise.resolve({ id: "plan" }) };
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.admin.mockResolvedValue({ id: "admin" });
  m.find.mockResolvedValue({ id: "plan", name: "Plan sin historial" });
  m.bookings.mockResolvedValue(0);
  m.reserved.mockResolvedValue(0);
  m.transaction.mockImplementation(async (cb) =>
    cb({
      tour: { findUnique: m.find, delete: m.remove },
      booking: { count: m.bookings },
      tourDeparture: { count: m.reserved, deleteMany: m.departures },
      uploadIntent: { deleteMany: m.uploads },
      adminAction: { create: m.audit },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
it("admin deletes a history-free plan with scoped cleanup and transactional audit", async () => {
  expect((await DELETE(req(), context)).status).toBe(200);
  expect(m.bookings).toHaveBeenCalledExactlyOnceWith({
    where: { OR: [{ tourId: "plan" }, { departure: { tourId: "plan" } }] },
  });
  expect(m.departures).toHaveBeenCalledExactlyOnceWith({
    where: { tourId: "plan", bookings: { none: {} }, reservedSeats: 0 },
  });
  expect(m.uploads).toHaveBeenCalledExactlyOnceWith({
    where: { tourId: "plan" },
  });
  expect(m.remove).toHaveBeenCalledExactlyOnceWith({ where: { id: "plan" } });
  expect(m.audit).toHaveBeenCalledExactlyOnceWith({
    data: {
      actorId: "admin",
      action: "PLAN_DELETED",
      targetId: "plan",
      note: JSON.stringify({
        name: "Plan sin historial",
        reason: "Plan de prueba descartado",
      }),
    },
  });
  expect(m.audit.mock.invocationCallOrder[0]).toBeLessThan(
    m.remove.mock.invocationCallOrder[0],
  );
  expect(m.transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: "Serializable",
  });
});
it.each([401, 403])("blocks unauthorized deletion: %s", async (status) => {
  m.admin.mockRejectedValue(new DomainError("No autorizado", status));
  expect((await DELETE(req(), context)).status).toBe(status);
  expect(m.transaction).not.toHaveBeenCalled();
});
it.each(["booking", "reserved-departure"])(
  "preserves all data when %s history exists",
  async (kind) => {
    if (kind === "booking") m.bookings.mockResolvedValue(1);
    else m.reserved.mockResolvedValue(1);
    const response = await DELETE(req(), context);
    expect(response.status).toBe(409);
    expect((await response.json()).error).toContain("Puedes retirarlo");
    expect(m.departures).not.toHaveBeenCalled();
    expect(m.uploads).not.toHaveBeenCalled();
    expect(m.remove).not.toHaveBeenCalled();
    expect(m.audit).not.toHaveBeenCalled();
  },
);
it("requires an existing plan", async () => {
  m.find.mockResolvedValue(null);
  expect((await DELETE(req(), context)).status).toBe(404);
  expect(m.remove).not.toHaveBeenCalled();
});
it("requires confirmation, reason and same-origin requests", async () => {
  expect(
    (await DELETE(req({ confirmed: false, reason: "Motivo válido" }), context))
      .status,
  ).toBe(422);
  expect(
    (await DELETE(req({ confirmed: true, reason: "" }), context)).status,
  ).toBe(422);
  expect(
    (await DELETE(req(undefined, "https://other.test"), context)).status,
  ).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
});
it.each(["P2003", "P2034"])(
  "reports a concurrent integrity conflict safely: %s",
  async (code) => {
    m.transaction.mockRejectedValue({ code });
    expect((await DELETE(req(), context)).status).toBe(409);
  },
);
