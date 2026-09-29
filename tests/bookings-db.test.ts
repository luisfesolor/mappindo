import {
  adminBookings,
  adminBooking,
  bookingFilters,
} from "@/modules/bookings/admin-query";
import {
  rankedHostReputations,
  hostSuggestions,
  publicHosts,
} from "@/modules/providers/catalog";
import { createReview, moderateReview } from "@/modules/reviews/service";
import { publicPlanReviews, reviewReputation } from "@/modules/reviews/queries";
import {
  getPaymentCollectionState,
  savePaymentSettings,
} from "@/modules/payments/settings";
import "dotenv/config";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  actor: vi.fn(),
  providerActor: vi.fn(),
  sendMail: vi.fn(),
  db: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({
  admin: m.admin,
  actor: m.actor,
  providerActor: m.providerActor,
}));
vi.mock("@/lib/mail", () => ({ sendMail: m.sendMail }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: m.db }));
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ensurePublishedLegal } from "./helpers/legal-db";
import {
  cancelBooking,
  completeBooking,
  reserve as reserveBooking,
  createDeparture,
  changeDeparture,
} from "@/modules/bookings/service";
import { myBooking, bookingsForAccount } from "@/modules/bookings/queries";
import { notifyBooking } from "@/modules/bookings/email";

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")(
  "real PostgreSQL booking transactions",
  () => {
    let client: PrismaClient;
    let owner: { id: string; provider: { id: string } };
    let traveler: { id: string };
    let other: { id: string };
    let tourId: string;
    let categoryId: string;
    let departureId: string;
    let riskVersionId: string;
    const reserve = (input: { departureId: string; guests: number }) => reserveBooking({ ...input, riskDocumentVersionId: riskVersionId, acceptRiskAcknowledgement: true });
    let abort = false;
    let clock = Date.now() + 864000000;
    const future = () => new Date((clock += 60000)).toISOString();
    beforeAll(async () => {
      expect(process.env.NODE_ENV).toBe("test");
      expect(["localhost", "127.0.0.1"]).toContain(
        new URL(process.env.DATABASE_URL!).hostname,
      );
      client = new PrismaClient({
        adapter: new PrismaPg({
          connectionString: process.env.DATABASE_URL,
          max: 5,
        }),
      });
      m.db.mockImplementation(
        () =>
          new Proxy(client, {
            get(target, key) {
              if (key === "$transaction")
                return (
                  callback: (tx: Prisma.TransactionClient) => Promise<unknown>,
                ) =>
                  target.$transaction(async (tx) => {
                    const result = await callback(tx);
                    if (abort) throw new Error("forced rollback after writes");
                    return result;
                  });
              return Reflect.get(target, key);
            },
          }),
      );
      const prefix = `bookings-test-${crypto.randomUUID()}`;
      const users = await Promise.all(
        ["owner", "traveler", "other"].map((role) =>
          client.user.create({
            data: {
              id: `${prefix}-${role}`,
              name: role,
              email: `${prefix}-${role}@example.test`,
              emailVerified: true,
            },
          }),
        ),
      );
      const provider = await client.providerProfile.create({
        data: {
          userId: users[0].id,
          type: "LOCAL_HOST",
          displayName: "Booking test host",
          city: "Bogotá",
          bio: "",
          languages: ["es"],
          verifications: { create: { kind: "IDENTITY", status: "APPROVED" } },
        },
      });
      await client.userRole.create({
        data: { userId: users[0].id, role: "PROVIDER" },
      });
      owner = { id: users[0].id, provider };
      riskVersionId = (await ensurePublishedLegal(client, "RISK_ACKNOWLEDGEMENT")).id;
      traveler = { id: users[1].id };
      other = { id: users[2].id };
      categoryId = prefix;
      await client.tourCategory.create({
        data: { id: categoryId, name: "Booking test" },
      });
      const tour = await client.tour.create({
        data: {
          providerId: provider.id,
          categoryId,
          slug: prefix,
          city: "Bogotá",
          citySlug: "bogota",
          name: "Plan de pruebas de reservas",
          description: "Prueba",
          durationMinutes: 60,
          priceCop: 60000,
          minGuests: 1,
          maxGuests: 6,
          languages: ["es"],
          includes: "",
          excludes: "",
          recommendations: "",
          cancellationPolicy: "Política snapshot",
          status: "PUBLISHED",
          stops: {
            create: {
              position: 0,
              name: "Museo",
              description: "",
              address: "Entrada principal",
              durationMinutes: 10,
              latitude: 4.6,
              longitude: -74.1,
            },
          },
        },
      });
      tourId = tour.id;
    });
    beforeEach(async () => {
      abort = false;
      m.admin.mockReset().mockResolvedValue(owner);
      m.actor.mockReset().mockResolvedValue(traveler);
      m.providerActor.mockReset().mockResolvedValue(owner);
      m.sendMail.mockReset().mockResolvedValue(undefined);
      await client.tour.update({
        where: { id: tourId },
        data: { status: "PUBLISHED", priceCop: 60000 },
      });
      departureId = (
        await createDeparture(tourId, { startsAt: future(), capacity: 6 })
      ).id;
    });
    afterAll(async () => {
      if (client) await client.$disconnect();
    });
    it("admin booking reads reject unauthorized callers", async () => {
      m.admin.mockRejectedValue(new Error("ADMIN required"));
      await expect(adminBookings(bookingFilters({}))).rejects.toThrow(
        "ADMIN required",
      );
      await expect(adminBooking("unknown")).rejects.toThrow("ADMIN required");
    });
    it("fails closed on absent or stale booking risk acknowledgement", async () => {
      await expect(reserveBooking({ departureId, guests: 1 })).rejects.toThrow();
      await expect(reserveBooking({ departureId, guests: 1, riskDocumentVersionId: "stale", acceptRiskAcknowledgement: true })).rejects.toThrow(/cambió/);
      expect(await client.booking.count({ where: { departureId } })).toBe(0);
    });
    it("pauses new reservations without blocking an existing cancellation", async () => {
      const existing = await reserve({ departureId, guests: 1 });
      await client.platformSettings.update({ where: { id: "platform" }, data: { bookingsEnabled: false } });
      try {
        await expect(reserve({ departureId, guests: 1 })).rejects.toMatchObject({
          status: 503, message: "Las nuevas reservas están temporalmente pausadas.",
        });
        await expect(cancelBooking(existing.id)).resolves.toMatchObject({ status: "CANCELLED" });
      } finally {
        await client.platformSettings.update({ where: { id: "platform" }, data: { bookingsEnabled: true } });
      }
    });
    it("admin searches real bookings by id, traveler, email, plan and creator", async () => {
      const b = await reserve({ departureId, guests: 2 });
      const risk = await client.legalAcceptance.findFirstOrThrow({ where: { bookingId: b.id, context: "BOOKING_RISK" } });
      expect(risk.legalDocumentVersionId).toBe(riskVersionId);
      expect(risk.contextSnapshot).toMatchObject({ tourId, guests: 2, unitPriceCop: 60000, cancellationPolicy: "Política snapshot" });
      const detail = await adminBooking(b.id);
      expect(detail?.user.id).toBe(traveler.id);
      expect(detail?.tour.provider.id).toBe(owner.provider.id);
      for (const q of [
        b.id,
        detail!.user.name,
        detail!.user.email,
        detail!.tour.name,
        detail!.tour.provider.displayName,
      ]) {
        const result = await adminBookings(
          bookingFilters({ q: `  ${q.toUpperCase()}  ` }),
        );
        expect(result.rows.some((r) => r.id === b.id)).toBe(true);
      }
      expect(
        (await adminBookings(bookingFilters({ q: b.id }))).rows[0].id,
      ).toBe(b.id);
      expect(
        (await adminBookings(bookingFilters({ q: `missing-${b.id}` }))).rows,
      ).toEqual([]);
      expect(await adminBooking("missing-booking")).toBeNull();
      expect(detail).toMatchObject({
        status: "CONFIRMED",
        guests: 2,
        totalCop: 120000,
        unitPriceCop: 60000,
        policySnapshot: "Política snapshot",
        departure: {
          id: departureId,
          capacity: 6,
          reservedSeats: 2,
          blocked: false,
        },
        payments: [],
      });
      expect(detail!.user).not.toHaveProperty("accounts");
      expect(detail!.tour.stops).toHaveLength(1);
      expect(JSON.stringify(detail)).not.toMatch(
        /password|idempotencyKey|sessionToken/,
      );
    });
    it("admin pagination and combined period/status/search remain stable", async () => {
      const original = await reserve({ departureId, guests: 1 });
      const source = await client.booking.findUniqueOrThrow({
        where: { id: original.id },
      });
      const prefix = `admin-pagination-${original.id}`;
      const ids = Array.from(
        { length: 52 },
        (_, i) => `${prefix}-${String(i).padStart(2, "0")}`,
      );
      try {
        await client.booking.createMany({
          data: ids.map((id) => ({
            ...source,
            id,
            createdAt: new Date("2020-01-01"),
            updatedAt: new Date("2020-01-01"),
          })),
        });
        const first = await adminBookings(
          bookingFilters({
            q: prefix,
            status: "CONFIRMED",
            period: "upcoming",
          }),
        );
        const second = await adminBookings(
          bookingFilters({
            q: prefix,
            status: "CONFIRMED",
            period: "upcoming",
            page: "2",
          }),
        );
        expect(first.rows.map((b) => b.id)).toEqual(ids.slice(0, 50));
        expect(second.rows.map((b) => b.id)).toEqual(ids.slice(50));
        expect(first.hasNext).toBe(true);
        expect(second.hasNext).toBe(false);
        expect(
          (await adminBookings(bookingFilters({ q: prefix, period: "past" })))
            .rows,
        ).toEqual([]);
        await client.booking.update({
          where: { id: ids[0] },
          data: { status: "CANCELLED" },
        });
        expect(
          (
            await adminBookings(
              bookingFilters({ q: prefix, status: "CANCELLED" }),
            )
          ).rows.map((b) => b.id),
        ).toEqual([ids[0]]);
        await client.tourDeparture.update({
          where: { id: departureId },
          data: { startsAt: new Date(Date.now() - 60000) },
        });
        expect(
          (
            await adminBookings(
              bookingFilters({
                q: prefix,
                status: "CANCELLED",
                period: "past",
              }),
            )
          ).rows.map((b) => b.id),
        ).toEqual([ids[0]]);
        expect(
          (
            await adminBookings(
              bookingFilters({
                q: prefix,
                status: "CANCELLED",
                period: "upcoming",
              }),
            )
          ).rows,
        ).toEqual([]);
      } finally {
        await client.booking.deleteMany({ where: { id: { in: ids } } });
      }
    });
    it("admin detail reads review and financial snapshot without changing the booking", async () => {
      const b = await completedBooking();
      m.actor.mockResolvedValue(traveler);
      await createReview(b.id, {
        rating: 4,
        body: "Una prueba de reseña para Admin.",
      });
      const before = await client.booking.findUniqueOrThrow({
        where: { id: b.id },
      });
      const detail = await adminBooking(b.id);
      expect(detail).toMatchObject({
        completedAt: before.completedAt,
        commissionBps: before.commissionBps,
        commissionCop: before.commissionCop,
        providerAmountCop: before.providerAmountCop,
        review: {
          rating: 4,
          status: "VISIBLE",
          body: "Una prueba de reseña para Admin.",
        },
      });
      await adminBookings(bookingFilters({ q: b.id }));
      expect(await client.booking.findUnique({ where: { id: b.id } })).toEqual(
        before,
      );
    });
    it("creates a future departure in Colombia timezone", async () =>
      expect(
        await client.tourDeparture.findUnique({ where: { id: departureId } }),
      ).toMatchObject({
        tourId,
        capacity: 6,
        reservedSeats: 0,
        timezone: "America/Bogota",
      }));
    it("requires provider authorization", async () => {
      m.providerActor.mockRejectedValue(new Error("not provider"));
      await expect(
        createDeparture(tourId, { startsAt: future(), capacity: 6 }),
      ).rejects.toThrow("not provider");
    });
    it("rejects another owner's creation and modifications", async () => {
      m.providerActor.mockResolvedValue({
        id: other.id,
        provider: { id: "other-provider" },
      });
      await expect(
        createDeparture(tourId, { startsAt: future(), capacity: 6 }),
      ).rejects.toThrow("Plan no encontrado");
      await expect(
        changeDeparture(tourId, departureId, { blocked: true }),
      ).rejects.toThrow("Plan no encontrado");
    });
    it("rejects unpublished and past creation", async () => {
      await expect(
        createDeparture(tourId, {
          startsAt: new Date(0).toISOString(),
          capacity: 6,
        }),
      ).rejects.toThrow("futuras");
      await client.tour.update({
        where: { id: tourId },
        data: { status: "DRAFT" },
      });
      await expect(
        createDeparture(tourId, { startsAt: future(), capacity: 6 }),
      ).rejects.toThrow("Publica");
    });
    it("prevents duplicate dates", async () => {
      const d = await client.tourDeparture.findUniqueOrThrow({
        where: { id: departureId },
      });
      await expect(
        createDeparture(tourId, {
          startsAt: d.startsAt.toISOString(),
          capacity: 6,
        }),
      ).rejects.toThrow("Ya existe");
    });
    it("confirms with server snapshots and no payment, then sends two emails after commit", async () => {
      m.sendMail.mockImplementation(async () => {
        expect(await client.booking.count({ where: { departureId } })).toBe(1);
        expect(
          (
            await client.tourDeparture.findUniqueOrThrow({
              where: { id: departureId },
            })
          ).reservedSeats,
        ).toBe(2);
      });
      const b = await reserve({ departureId, guests: 2 });
      expect(b).toMatchObject({
        status: "CONFIRMED",
        unitPriceCop: 60000,
        totalCop: 120000,
        guests: 2,
        policySnapshot: "Política snapshot",
        expiresAt: null,
      });
      expect(b.providerAmountCop + b.commissionCop).toBe(b.totalCop);
      expect(await client.payment.count({ where: { bookingId: b.id } })).toBe(
        0,
      );
      expect(m.sendMail).toHaveBeenCalledTimes(2);
      expect(m.sendMail.mock.calls[0][1].text).toContain("Entrada principal");
    });
    it("does not oversell concurrent transactions", async () => {
      m.actor.mockResolvedValueOnce(traveler).mockResolvedValueOnce(other);
      const results = await Promise.allSettled([
        reserve({ departureId, guests: 4 }),
        reserve({ departureId, guests: 4 }),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(4);
      expect(await client.booking.count({ where: { departureId } })).toBe(1);
    });
    it("uses the latest server price and immutable policy snapshot", async () => {
      await client.tour.update({
        where: { id: tourId },
        data: { priceCop: 75000 },
      });
      const b = await reserve({ departureId, guests: 2 });
      expect(b).toMatchObject({
        unitPriceCop: 75000,
        totalCop: 150000,
        policySnapshot: "Política snapshot",
      });
      await client.tour.update({
        where: { id: tourId },
        data: { priceCop: 90000, cancellationPolicy: "Nueva política" },
      });
      expect(
        await client.booking.findUnique({ where: { id: b.id } }),
      ).toMatchObject({
        unitPriceCop: 75000,
        totalCop: 150000,
        policySnapshot: "Política snapshot",
      });
      await client.tour.update({
        where: { id: tourId },
        data: { cancellationPolicy: "Política snapshot" },
      });
    });
    it("prevents concurrent active duplicates", async () => {
      const results = await Promise.allSettled([
        reserve({ departureId, guests: 1 }),
        reserve({ departureId, guests: 1 }),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(await client.booking.count({ where: { departureId } })).toBe(1);
    });
    it("rolls back both booking and seats if transaction fails after writes", async () => {
      abort = true;
      await expect(reserve({ departureId, guests: 2 })).rejects.toThrow(
        "forced rollback",
      );
      abort = false;
      expect(await client.booking.count({ where: { departureId } })).toBe(0);
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(0);
      expect(m.sendMail).not.toHaveBeenCalled();
    });
    it("keeps a confirmed booking when SMTP fails", async () => {
      m.sendMail.mockRejectedValue(new Error("SMTP offline"));
      const b = await reserve({ departureId, guests: 2 });
      expect(b.status).toBe("CONFIRMED");
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(2);
    });
    it("does not propagate email lookup failure", async () => {
      await expect(notifyBooking("missing-booking")).resolves.toBeUndefined();
    });
    it.each(["past", "blocked", "full", "unpublished", "own"])(
      "rejects %s booking on the server",
      async (kind) => {
        if (kind === "past")
          await client.tourDeparture.update({
            where: { id: departureId },
            data: { startsAt: new Date(0) },
          });
        if (kind === "blocked")
          await changeDeparture(tourId, departureId, { blocked: true });
        if (kind === "full")
          await client.tourDeparture.update({
            where: { id: departureId },
            data: { reservedSeats: 6 },
          });
        if (kind === "unpublished")
          await client.tour.update({
            where: { id: tourId },
            data: { status: "PAUSED" },
          });
        if (kind === "own") m.actor.mockResolvedValue(owner);
        await expect(reserve({ departureId, guests: 1 })).rejects.toThrow();
        expect(await client.booking.count({ where: { departureId } })).toBe(0);
      },
    );
    it("protects booked dates and capacity, permits blocking and safe capacity edits", async () => {
      await reserve({ departureId, guests: 3 });
      const d = await client.tourDeparture.findUniqueOrThrow({
        where: { id: departureId },
      });
      await expect(
        changeDeparture(tourId, departureId, null, true),
      ).rejects.toThrow("tiene reservas");
      await expect(
        changeDeparture(tourId, departureId, {
          startsAt: future(),
          capacity: 6,
        }),
      ).rejects.toThrow("fecha");
      await expect(
        changeDeparture(tourId, departureId, {
          startsAt: d.startsAt.toISOString(),
          capacity: 2,
        }),
      ).rejects.toThrow("capacidad");
      expect(
        await changeDeparture(tourId, departureId, {
          startsAt: d.startsAt.toISOString(),
          capacity: 4,
        }),
      ).toMatchObject({ capacity: 4, reservedSeats: 3 });
      expect(
        await changeDeparture(tourId, departureId, { blocked: true }),
      ).toMatchObject({ blocked: true, reservedSeats: 3 });
      expect(
        await changeDeparture(tourId, departureId, { blocked: false }),
      ).toMatchObject({ blocked: false });
    });
    it("edits and deletes an unbooked departure", async () => {
      expect(
        await changeDeparture(tourId, departureId, {
          startsAt: future(),
          capacity: 5,
        }),
      ).toMatchObject({ capacity: 5 });
      await changeDeparture(tourId, departureId, null, true);
      expect(
        await client.tourDeparture.findUnique({ where: { id: departureId } }),
      ).toBeNull();
    });
    it("scopes traveler details/lists and received bookings server-side", async () => {
      const b = await reserve({ departureId, guests: 1 });
      expect((await myBooking(b.id))?.id).toBe(b.id);
      m.actor.mockResolvedValue(other);
      expect(await myBooking(b.id)).toBeNull();
      expect(
        (await bookingsForAccount(false, false, 0)).every(
          (row) => row.userId === other.id,
        ),
      ).toBe(true);
      expect(
        (await bookingsForAccount(true, false, 0)).some(
          (row) => row.id === b.id,
        ),
      ).toBe(true);
      m.providerActor.mockResolvedValue({
        id: other.id,
        provider: { id: "another-provider" },
      });
      expect(await bookingsForAccount(true, false, 0)).toHaveLength(0);
    });

    it("cancels own reservation and emails only after commit", async () => {
      const b = await reserve({ departureId, guests: 2 });
      m.sendMail.mockReset().mockImplementation(async () => {
        expect(
          (await client.booking.findUniqueOrThrow({ where: { id: b.id } }))
            .status,
        ).toBe("CANCELLED");
        expect(
          (
            await client.tourDeparture.findUniqueOrThrow({
              where: { id: departureId },
            })
          ).reservedSeats,
        ).toBe(0);
      });
      await cancelBooking(b.id);
      expect((await myBooking(b.id))?.status).toBe("CANCELLED");
      expect(
        (await bookingsForAccount(true, false, 0)).some((row) => row.id === b.id),
      ).toBe(false);
      expect(
        (await bookingsForAccount(true, false, 0, true)).find(
          (row) => row.id === b.id,
        )?.status,
      ).toBe("CANCELLED");
      m.actor.mockResolvedValue(other);
      expect(
        (await bookingsForAccount(false, false, 0, true)).some(
          (row) => row.id === b.id,
        ),
      ).toBe(false);
      expect(m.sendMail).toHaveBeenCalledTimes(2);
      expect(m.sendMail.mock.calls[0][1].subject).toContain("cancelada");
      expect(m.sendMail.mock.calls[1][1].text).not.toContain("Reserva confirmada");
    });
    it("rejects another traveler's cancellation", async () => {
      const b = await reserve({ departureId, guests: 2 });
      m.actor.mockResolvedValue(other);
      await expect(cancelBooking(b.id)).rejects.toThrow(
        "Reserva no encontrada",
      );
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(2);
    });
    it.each(["COMPLETED", "EXPIRED", "PENDING_PAYMENT"] as const)(
      "rejects cancelling %s",
      async (status) => {
        const b = await reserve({ departureId, guests: 2 });
        await client.booking.update({ where: { id: b.id }, data: { status } });
        await expect(cancelBooking(b.id)).rejects.toThrow(
          "no se puede cancelar",
        );
        expect(
          (
            await client.tourDeparture.findUniqueOrThrow({
              where: { id: departureId },
            })
          ).reservedSeats,
        ).toBe(2);
      },
    );
    it("rejects cancelling a departure that has started", async () => {
      const b = await reserve({ departureId, guests: 2 });
      await client.tourDeparture.update({
        where: { id: departureId },
        data: { startsAt: new Date(Date.now() - 1000) },
      });
      await expect(cancelBooking(b.id)).rejects.toThrow("ya comenzó");
    });
    it("repeated and concurrent cancellation releases seats and emails exactly once", async () => {
      const b = await reserve({ departureId, guests: 2 });
      m.sendMail.mockClear();
      await Promise.all([cancelBooking(b.id), cancelBooking(b.id)]);
      await cancelBooking(b.id);
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(0);
      expect(m.sendMail).toHaveBeenCalledTimes(2);
      const replacement = await reserve({ departureId, guests: 6 });
      expect(replacement.status).toBe("CONFIRMED");
    });
    it("rolls back cancelled status and released seats on failure", async () => {
      const b = await reserve({ departureId, guests: 2 });
      m.sendMail.mockClear();
      abort = true;
      await expect(cancelBooking(b.id)).rejects.toThrow("forced rollback");
      abort = false;
      expect(
        (await client.booking.findUniqueOrThrow({ where: { id: b.id } }))
          .status,
      ).toBe("CONFIRMED");
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(2);
      expect(m.sendMail).not.toHaveBeenCalled();
    });
    it("never makes reserved seats negative", async () => {
      const b = await reserve({ departureId, guests: 2 });
      await client.tourDeparture.update({
        where: { id: departureId },
        data: { reservedSeats: 1 },
      });
      await expect(cancelBooking(b.id)).rejects.toThrow("liberar los cupos");
      expect(
        (await client.booking.findUniqueOrThrow({ where: { id: b.id } }))
          .status,
      ).toBe("CONFIRMED");
    });
    it("SMTP failure cannot undo cancellation", async () => {
      const b = await reserve({ departureId, guests: 2 });
      m.sendMail.mockRejectedValue(new Error("SMTP offline"));
      await expect(cancelBooking(b.id)).resolves.toMatchObject({
        status: "CANCELLED",
      });
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(0);
    });
    it("only admin can change payment settings", async () => {
      m.admin.mockRejectedValue(new Error("ADMIN required"));
      await expect(
        savePaymentSettings({ onlinePaymentsEnabled: true }),
      ).rejects.toThrow("ADMIN required");
    });
    it("persists payment intention with audit while bookings stay payment-free", async () => {
      const original = await getPaymentCollectionState();
      try {
        await savePaymentSettings({ onlinePaymentsEnabled: false });
        expect(await getPaymentCollectionState()).toMatchObject({
          onlinePaymentsEnabled: false,
          onlinePaymentsActive: false,
        });
        await savePaymentSettings({ onlinePaymentsEnabled: true });
        expect(await getPaymentCollectionState()).toEqual({
          onlinePaymentsEnabled: true,
          paymentIntegrationReady: false,
          onlinePaymentsActive: false,
        });
        expect(
          await client.adminAction.findFirst({
            where: {
              actorId: owner.id,
              action: "PAYMENT_SETTINGS_UPDATED",
              note: { contains: "false → true" },
            },
          }),
        ).not.toBeNull();
        const b = await reserve({ departureId, guests: 2 });
        expect(b.status).toBe("CONFIRMED");
        expect(await client.payment.count({ where: { bookingId: b.id } })).toBe(
          0,
        );
      } finally {
        await savePaymentSettings({
          onlinePaymentsEnabled: original.onlinePaymentsEnabled,
        });
      }
    });
    it("rolls back settings and audit together", async () => {
      const original = await getPaymentCollectionState();
      const count = await client.adminAction.count({
        where: { actorId: owner.id },
      });
      abort = true;
      await expect(
        savePaymentSettings({
          onlinePaymentsEnabled: !original.onlinePaymentsEnabled,
        }),
      ).rejects.toThrow("forced rollback");
      abort = false;
      expect(await getPaymentCollectionState()).toEqual(original);
      expect(
        await client.adminAction.count({ where: { actorId: owner.id } }),
      ).toBe(count);
    });

    async function elapsedBooking() {
      const b = await reserve({ departureId, guests: 2 });
      await client.tourDeparture.update({
        where: { id: departureId },
        data: { startsAt: new Date(Date.now() - 3600000) },
      });
      return b;
    }
    async function completedBooking() {
      const b = await elapsedBooking();
      await completeBooking(b.id);
      return b;
    }
    it("owner completes only the selected booking, preserving capacity and completion timestamp on retry", async () => {
      const a = await reserve({ departureId, guests: 2 });
      m.actor.mockResolvedValue(other);
      const b = await reserve({ departureId, guests: 1 });
      await client.tourDeparture.update({
        where: { id: departureId },
        data: { startsAt: new Date(Date.now() - 3600000) },
      });
      const [first, second] = await Promise.all([
        completeBooking(a.id),
        completeBooking(a.id),
      ]);
      expect(first.status).toBe("COMPLETED");
      expect(first.completedAt).toBeInstanceOf(Date);
      expect(second.completedAt).toEqual(first.completedAt);
      expect(
        (await client.booking.findUniqueOrThrow({ where: { id: b.id } }))
          .status,
      ).toBe("CONFIRMED");
      expect(
        (
          await client.tourDeparture.findUniqueOrThrow({
            where: { id: departureId },
          })
        ).reservedSeats,
      ).toBe(3);
      m.actor.mockResolvedValue(traveler);
      expect((await myBooking(a.id))?.status).toBe("COMPLETED");
      expect(
        (await bookingsForAccount(true, true, 0)).find((row) => row.id === a.id)
          ?.status,
      ).toBe("COMPLETED");
    });
    it("does not complete before departure", async () => {
      const b = await reserve({ departureId, guests: 1 });
      await expect(completeBooking(b.id)).rejects.toMatchObject({
        status: 409,
      });
    });
    it("does not complete another provider's booking", async () => {
      const b = await elapsedBooking();
      m.providerActor.mockResolvedValue({
        id: other.id,
        provider: { id: "other-provider" },
      });
      await expect(completeBooking(b.id)).rejects.toMatchObject({
        status: 404,
      });
    });
    it.each(["CANCELLED", "EXPIRED", "PENDING_PAYMENT"] as const)(
      "cannot complete %s",
      async (status) => {
        const b = await elapsedBooking();
        await client.booking.update({ where: { id: b.id }, data: { status } });
        await expect(completeBooking(b.id)).rejects.toMatchObject({
          status: 409,
        });
      },
    );
    it("rolls back completion on transaction failure", async () => {
      const b = await elapsedBooking();
      abort = true;
      await expect(completeBooking(b.id)).rejects.toThrow("forced rollback");
      abort = false;
      expect(
        await client.booking.findUnique({ where: { id: b.id } }),
      ).toMatchObject({ status: "CONFIRMED", completedAt: null });
    });
    it("creates exactly one immutable verified review during concurrent submissions", async () => {
      const b = await completedBooking();
      const results = await Promise.allSettled([
        createReview(b.id, {
          rating: 5,
          body: "  Excelente plan con nuestro anfitrión.  ",
        }),
        createReview(b.id, {
          rating: 3,
          body: "Otra opinión que no debe duplicarse.",
        }),
      ]);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      expect(await client.review.count({ where: { bookingId: b.id } })).toBe(1);
      const r = await client.review.findUniqueOrThrow({
        where: { bookingId: b.id },
      });
      expect(r.status).toBe("VISIBLE");
      expect(r.body).toBe(r.body.trim());
      await expect(
        createReview(b.id, {
          rating: 1,
          body: "Cambiar lo que ya había enviado.",
        }),
      ).rejects.toMatchObject({ status: 409 });
      expect(
        await client.review.findUnique({ where: { bookingId: b.id } }),
      ).toEqual(r);
      expect((await myBooking(b.id))?.review).toMatchObject({
        body: r.body,
        rating: r.rating,
      });
    });
    it.each(["CONFIRMED", "CANCELLED", "EXPIRED"] as const)(
      "does not review %s",
      async (status) => {
        const b = await completedBooking();
        await client.booking.update({ where: { id: b.id }, data: { status } });
        await expect(
          createReview(b.id, {
            rating: 5,
            body: "Un plan con buena compañía.",
          }),
        ).rejects.toMatchObject({ status: 409 });
      },
    );
    it("requires completedAt and rejects another traveler or self-review", async () => {
      const b = await completedBooking();
      m.actor.mockResolvedValue(other);
      await expect(
        createReview(b.id, { rating: 5, body: "Un plan con buena compañía." }),
      ).rejects.toMatchObject({ status: 404 });
      m.actor.mockResolvedValue(traveler);
      await client.booking.update({
        where: { id: b.id },
        data: { completedAt: null },
      });
      await expect(
        createReview(b.id, { rating: 5, body: "Un plan con buena compañía." }),
      ).rejects.toMatchObject({ status: 409 });
      await client.booking.update({
        where: { id: b.id },
        data: { userId: owner.id, completedAt: new Date() },
      });
      m.actor.mockResolvedValue(owner);
      await expect(
        createReview(b.id, { rating: 5, body: "Un plan con buena compañía." }),
      ).rejects.toMatchObject({ status: 403 });
    });
    it("rejects injected relation IDs and review status", async () => {
      const b = await completedBooking();
      await expect(
        createReview(b.id, {
          rating: 5,
          body: "Un plan con buena compañía.",
          userId: other.id,
          status: "HIDDEN",
          tourId,
        }),
      ).rejects.toThrow();
      expect(await client.review.count({ where: { bookingId: b.id } })).toBe(0);
    });
    it("catalog and autocomplete fold accents, decomposed marks and common equivalents identically", async () => {
      const previous = await client.providerProfile.findUniqueOrThrow({
        where: { id: owner.provider.id },
      });
      try {
        for (const [source, query] of [
          ["Martín", "Martin"],
          ["José", "JOSE"],
          ["Muñoz", "Munoz"],
          ["Díaz", "Diaz"],
          ["Jose\u0301", "José"],
          ["Søren", "Soren"],
          ["Straße", "Strasse"],
          ["O’Neil", "O'Neil"],
          ["Jean–Luc", "Jean-Luc"],
          ["Œdipe", "Oedipe"],
        ]) {
          const displayName = source + " " + owner.provider.id;
          await client.providerProfile.update({
            where: { id: owner.provider.id },
            data: { displayName },
          });
          const input = "  " + query + " " + owner.provider.id + "  ";
          expect((await rankedHostReputations(input)).map((h) => h.id)).toEqual(
            [owner.provider.id],
          );
          expect((await hostSuggestions(input)).map((h) => h.id)).toEqual([
            owner.provider.id,
          ]);
          expect((await hostSuggestions(input))[0].displayName).toBe(
            displayName,
          );
        }
        expect(await hostSuggestions("missing-" + owner.provider.id)).toEqual(
          [],
        );
      } finally {
        await client.providerProfile.update({
          where: { id: owner.provider.id },
          data: { displayName: previous.displayName },
        });
      }
    });
    it("host catalog searches only names with trim and case folding and retains unreviewed hosts", async () => {
      const displayName = `Catálogo ${owner.provider.id}`;
      await client.providerProfile.update({
        where: { id: owner.provider.id },
        data: { displayName },
      });
      const found = await rankedHostReputations(
        `  ${displayName.toUpperCase()}  `,
      );
      expect(found.map((h) => h.id)).toEqual([owner.provider.id]);
      expect(
        await rankedHostReputations(`missing-${owner.provider.id}`),
      ).toEqual([]);
      expect(await rankedHostReputations(`${owner.id}@example.test`)).toEqual(
        [],
      );
      expect((await publicHosts(displayName))[0].id).toBe(owner.provider.id);
      const reviews = await client.review.findMany({
        where: { booking: { tourId }, status: "VISIBLE" },
        select: { id: true },
      });
      try {
        await client.review.updateMany({
          where: { id: { in: reviews.map((r) => r.id) } },
          data: { status: "HIDDEN" },
        });
        expect((await rankedHostReputations(displayName))[0]).toMatchObject({
          average: null,
          count: 0,
          publishedPlans: 1,
        });
      } finally {
        await client.review.updateMany({
          where: { id: { in: reviews.map((r) => r.id) } },
          data: { status: "VISIBLE" },
        });
      }
    });
    it("host catalog aggregates only visible ratings and uses the global visible prior", async () => {
      const booking = await completedBooking();
      m.actor.mockResolvedValue(traveler);
      const review = await createReview(booking.id, {
        rating: 2,
        body: "Opinión de prueba para el catálogo.",
      });
      const getHost = async () =>
        (await rankedHostReputations()).find(
          (h) => h.id === owner.provider.id,
        )!;
      const before = await getHost();
      expect({ average: before.average, count: before.count }).toEqual(
        await reviewReputation({ tour: { providerId: owner.provider.id } }),
      );
      await moderateReview(review.id, { status: "HIDDEN" });
      const hidden = await getHost();
      expect(hidden.count).toBe(before.count - 1);
      expect(hidden.average).toBeCloseTo(
        (before.average! * before.count - 2) / hidden.count,
      );
      const global = await client.review.aggregate({
        where: { status: "VISIBLE" },
        _avg: { rating: true },
      });
      expect(hidden.globalAverage).toBe(global._avg.rating);
    });
    it("moderation updates plan and host aggregates, retains author review, and audits both transitions", async () => {
      const a = await reserve({ departureId, guests: 1 });
      m.actor.mockResolvedValue(other);
      const b = await reserve({ departureId, guests: 1 });
      await client.tourDeparture.update({
        where: { id: departureId },
        data: { startsAt: new Date(Date.now() - 3600000) },
      });
      await completeBooking(a.id);
      await completeBooking(b.id);
      m.actor.mockResolvedValue(traveler);
      const r = await createReview(a.id, {
        rating: 3,
        body: "El recorrido estuvo bien organizado.",
      });
      m.actor.mockResolvedValue(other);
      await createReview(b.id, {
        rating: 5,
        body: "Muy buen recorrido, lo recomiendo.",
      });
      const initial = await publicPlanReviews(tourId);
      // Prior test reviews belong to the same tour, so compare against the real aggregate.
      const publicBefore = await client.review.aggregate({
        where: { status: "VISIBLE", booking: { tourId } },
        _avg: { rating: true },
        _count: { id: true },
      });
      expect(initial.reputation).toEqual({
        average: publicBefore._avg.rating,
        count: publicBefore._count.id,
      });
      expect(initial.rows[0].createdAt.getTime()).toBeGreaterThanOrEqual(
        initial.rows.at(-1)!.createdAt.getTime(),
      );
      await moderateReview(r.id, { status: "HIDDEN" });
      const hidden = await publicPlanReviews(tourId);
      expect(hidden.rows.some((row) => row.id === r.id)).toBe(false);
      expect(hidden.reputation.count).toBe(initial.reputation.count - 1);
      expect(hidden.reputation.average).toBeCloseTo(
        (initial.reputation.average! * initial.reputation.count - 3) /
          (initial.reputation.count - 1),
      );
      expect(
        await reviewReputation({ tour: { providerId: owner.provider.id } }),
      ).toEqual(hidden.reputation);
      m.actor.mockResolvedValue(traveler);
      expect((await myBooking(a.id))?.review?.status).toBe("HIDDEN");
      await moderateReview(r.id, { status: "VISIBLE" });
      expect((await publicPlanReviews(tourId)).reputation).toEqual(
        initial.reputation,
      );
      expect(
        (
          await client.adminAction.findMany({
            where: { targetId: r.id },
            orderBy: { createdAt: "asc" },
          })
        ).map((row) => row.action),
      ).toEqual(["REVIEW_HIDDEN", "REVIEW_RESTORED"]);
    });
    it("admin-only moderation rolls back with its audit", async () => {
      const b = await completedBooking();
      const r = await createReview(b.id, {
        rating: 4,
        body: "Una salida muy agradable y completa.",
      });
      m.admin.mockRejectedValueOnce(new Error("ADMIN required"));
      await expect(moderateReview(r.id, { status: "HIDDEN" })).rejects.toThrow(
        "ADMIN required",
      );
      abort = true;
      await expect(moderateReview(r.id, { status: "HIDDEN" })).rejects.toThrow(
        "forced rollback",
      );
      abort = false;
      expect(
        (await client.review.findUniqueOrThrow({ where: { id: r.id } })).status,
      ).toBe("VISIBLE");
      expect(
        await client.adminAction.count({ where: { targetId: r.id } }),
      ).toBe(0);
    });
    it("returns no fabricated rating for an unreviewed plan", async () => {
      expect(await reviewReputation({ tourId: "missing-plan" })).toEqual({
        average: null,
        count: 0,
      });
    });
  },
);
