import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  actor: vi.fn(),
  find: vi.fn(),
  update: vi.fn(),
  bookings: vi.fn(),
  reserved: vi.fn(),
  departures: vi.fn(),
  uploads: vi.fn(),
  remove: vi.fn(),
  transaction: vi.fn(),
  lock: vi.fn(),
  list: vi.fn(),
  count: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ providerActor: m.actor }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: () => ({ $transaction: m.transaction, tour: { findMany: m.list, count: m.count } }),
}));
import { DELETE, PATCH } from "@/app/api/tours/[id]/route";
import { discover } from "@/modules/tours/discovery";
import { DomainError } from "@/lib/errors";
const context = { params: Promise.resolve({ id: "plan" }) };
const req = (
  method = "DELETE",
  body: object = { confirmed: true },
  origin = "http://localhost:3000",
) =>
  new Request("http://localhost:3000/api/tours/plan", {
    method,
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.actor.mockResolvedValue({ id: "owner", provider: { id: "provider" } });
  m.find.mockResolvedValue({
    id: "plan",
    status: "PUBLISHED",
    publishedAt: new Date(),
  });
  m.bookings.mockResolvedValue(0);
  m.lock.mockResolvedValue([]);
  m.reserved.mockResolvedValue(0);
  m.update.mockImplementation(async ({ data }) => ({ id: "plan", ...data }));
  m.transaction.mockImplementation(async (cb) =>
    cb({
      $queryRaw: m.lock,
      tour: { findFirst: m.find, update: m.update, delete: m.remove },
      booking: { count: m.bookings },
      tourDeparture: { count: m.reserved, deleteMany: m.departures },
      uploadIntent: { deleteMany: m.uploads },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
it("owner withdraws a publication without deleting data", async () => {
  const response = await PATCH(req("PATCH", { status: "PAUSED" }), context);
  expect(response.status).toBe(200);
  expect((await response.json()).status).toBe("PAUSED");
  expect(m.find).toHaveBeenCalledWith(
    expect.objectContaining({ where: { id: "plan", providerId: "provider" } }),
  );
  expect(m.remove).not.toHaveBeenCalled();
});
it("owner deletes a history-free plan with scoped cleanup", async () => {
  expect((await DELETE(req(), context)).status).toBe(200);
  expect(m.find).toHaveBeenCalledWith({
    where: { id: "plan", providerId: "provider" },
  });
  expect(m.remove).toHaveBeenCalledExactlyOnceWith({ where: { id: "plan" } });
  expect(m.departures).toHaveBeenCalledWith({
    where: { tourId: "plan", bookings: { none: {} }, reservedSeats: 0 },
  });
  expect(m.transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: "Serializable",
  });
});
it("another owner cannot withdraw or delete", async () => {
  m.find.mockResolvedValue(null);
  expect((await DELETE(req(), context)).status).toBe(404);
  expect(
    (await PATCH(req("PATCH", { status: "PAUSED" }), context)).status,
  ).toBe(404);
  expect(m.update).not.toHaveBeenCalled();
  expect(m.remove).not.toHaveBeenCalled();
});
it.each([401, 403])("requires an authorized provider (%s)", async (code) => {
  m.actor.mockRejectedValue(new DomainError("No autorizado", code));
  expect((await DELETE(req(), context)).status).toBe(code);
  expect(m.transaction).not.toHaveBeenCalled();
});
it.each(["bookings", "reserved"] as const)(
  "preserves %s history",
  async (key) => {
    m[key].mockResolvedValue(1);
    expect((await DELETE(req(), context)).status).toBe(409);
    expect(m.remove).not.toHaveBeenCalled();
    expect(m.departures).not.toHaveBeenCalled();
  },
);
it("rejects unconfirmed and cross-origin deletion", async () => {
  expect(
    (await DELETE(req("DELETE", { confirmed: false }), context)).status,
  ).toBe(422);
  expect(
    (
      await DELETE(
        req("DELETE", { confirmed: true }, "https://other.test"),
        context,
      )
    ).status,
  ).toBe(403);
  expect(m.remove).not.toHaveBeenCalled();
});
it("cannot withdraw a draft", async () => {
  m.find.mockResolvedValue({ status: "DRAFT" });
  expect(
    (await PATCH(req("PATCH", { status: "PAUSED" }), context)).status,
  ).toBe(409);
  expect(m.update).not.toHaveBeenCalled();
});
it("discovery excludes withdrawn plans in both query stages", async () => {
  m.list.mockResolvedValue([]);
  m.count.mockResolvedValue(0);
  expect((await discover({})).tours).toEqual([]);
  expect(m.count.mock.calls[0][0].where.status).toBe("PUBLISHED");
  expect(m.list).toHaveBeenCalledTimes(2);
  for (const [args] of m.list.mock.calls)
    expect(args.where.status).toBe("PUBLISHED");
});
