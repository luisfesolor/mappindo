import { beforeEach, expect, it, vi } from "vitest";
const mock = vi.hoisted(() => ({
  actor: vi.fn(),
  savedCount: vi.fn(),
  bookingCount: vi.fn(),
  nextBooking: vi.fn(),
  bookingList: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/authorization", () => ({
  actor: mock.actor,
  providerActor: mock.actor,
}));
vi.mock("@/lib/db", () => ({
  db: () => ({
    savedPlan: { count: mock.savedCount },
    booking: {
      count: mock.bookingCount,
      findFirst: mock.nextBooking,
      findMany: mock.bookingList,
    },
  }),
}));
import { travelerSummary } from "@/modules/bookings/traveler-summary";
import { bookingsForAccount } from "@/modules/bookings/queries";

beforeEach(() => {
  vi.clearAllMocks();
  mock.actor.mockResolvedValue({
    id: "own-account",
    provider: { id: "own-provider" },
  });
  mock.savedCount.mockResolvedValue(4);
  mock.bookingCount.mockResolvedValue(6);
  mock.nextBooking.mockResolvedValue(null);
  mock.bookingList.mockResolvedValue([]);
});
it("reads only the session account with aggregates and one minimal next reservation", async () => {
  expect(await travelerSummary()).toEqual({
    savedCount: 4,
    bookingCount: 6,
    nextBooking: null,
  });
  expect(mock.savedCount).toHaveBeenCalledWith({
    where: { userId: "own-account" },
  });
  expect(mock.bookingCount).toHaveBeenCalledWith({
    where: { userId: "own-account" },
  });
  const query = mock.nextBooking.mock.calls[0][0];
  expect(query.where).toEqual({
    userId: "own-account",
    status: "CONFIRMED",
    departure: { startsAt: { gte: expect.any(Date) } },
  });
  expect(query.orderBy).toEqual([
    { departure: { startsAt: "asc" } },
    { id: "asc" },
  ]);
  expect(query.select).toEqual({
    id: true,
    guests: true,
    departure: { select: { startsAt: true, timezone: true } },
    tour: { select: { name: true, city: true } },
  });
  expect(mock.bookingList).not.toHaveBeenCalled();
});
it("does not query activity when the verified account guard rejects access", async () => {
  mock.actor.mockRejectedValue(new Error("Verifica tu correo para continuar."));
  await expect(travelerSummary()).rejects.toThrow("Verifica tu correo");
  expect(mock.savedCount).not.toHaveBeenCalled();
  expect(mock.bookingCount).not.toHaveBeenCalled();
  expect(mock.nextBooking).not.toHaveBeenCalled();
});
it.each([false, true])(
  "cancellation filtering keeps account isolation and bounded pagination, received=%s",
  async (received) => {
    await bookingsForAccount(received, false, 2, true);
    expect(mock.bookingList).toHaveBeenCalledWith(
      expect.objectContaining({
        where: {
          ...(received
            ? { tour: { providerId: "own-provider" } }
            : { userId: "own-account" }),
          status: "CANCELLED",
        },
        take: 21,
        skip: 40,
      }),
    );
  },
);
it.each([false, true])(
  "date tabs exclude cancellation and retain date boundary, past=%s",
  async (past) => {
    await bookingsForAccount(false, past, 0);
    const { where } = mock.bookingList.mock.calls[0][0];
    expect(where.userId).toBe("own-account");
    expect(where.status).toEqual({ not: "CANCELLED" });
    expect(where.departure.startsAt).toEqual({
      [past ? "lt" : "gte"]: expect.any(Date),
    });
  },
);
