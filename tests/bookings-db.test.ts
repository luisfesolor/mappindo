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
  actor: vi.fn(),
  providerActor: vi.fn(),
  sendMail: vi.fn(),
  db: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({
  actor: m.actor,
  providerActor: m.providerActor,
}));
vi.mock("@/lib/mail", () => ({ sendMail: m.sendMail }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: m.db }));
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  reserve,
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
        },
      });
      owner = { id: users[0].id, provider };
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
      if (!client) return;
      if (tourId) {
        await client.booking.deleteMany({ where: { tourId } });
        await client.tourDeparture.deleteMany({ where: { tourId } });
        await client.tour.delete({ where: { id: tourId } });
      }
      if (owner)
        await client.providerProfile.delete({
          where: { id: owner.provider.id },
        });
      if (categoryId)
        await client.tourCategory.delete({ where: { id: categoryId } });
      if (owner)
        await client.user.deleteMany({
          where: { id: { in: [owner.id, traveler.id, other.id] } },
        });
      await client.$disconnect();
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
      expect(m.sendMail.mock.calls[0][2]).toContain("Entrada principal");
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
  },
);
