import "dotenv/config";
import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({ actor: vi.fn(), transaction: vi.fn() }));
vi.mock("@/modules/auth/authorization", () => ({ providerActor: m.actor }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: () => ({ $transaction: m.transaction }) }));
import { PrismaClient, type Prisma } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { saveTour, changeStatus } from "@/modules/tours/service";
import { blankPlan } from "@/modules/tours/wizard";
it.skipIf(process.env.MAPPINDO_MAPS_DB_TEST !== "1")(
  "real saveTour persists nullable and confirmed meeting points, rolls fixtures back",
  async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
    expect(process.env.NODE_ENV).toBe("test");
    const client = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: process.env.DATABASE_URL,
        max: 1,
      }),
    });
    const userId = `maps-test-${crypto.randomUUID()}`;
    const rollback = new Error("rollback-maps-fixture");
    try {
      await expect(
        client.$transaction(
          async (tx) => {
            await tx.tourCategory.upsert({
              where: { id: blankPlan.categoryId },
              create: { id: blankPlan.categoryId, name: "Maps fixture" },
              update: {},
            });
            await tx.user.create({
              data: {
                id: userId,
                name: "Maps test",
                email: `${userId}@example.test`,
                roles: { create: { role: "PROVIDER" } },
              },
            });
            const provider = await tx.providerProfile.create({
              data: {
                userId,
                type: "LOCAL_HOST",
                displayName: "Maps test",
                city: "Medellín",
                bio: "",
                languages: ["es"],
              },
            });
            m.actor.mockResolvedValue({ id: userId, provider });
            m.transaction.mockImplementation(
              (callback: (t: Prisma.TransactionClient) => unknown) =>
                callback(tx),
            );
            const draft = {
              ...blankPlan,
              name: "Prueba de punto de encuentro",
              city: "Medellín",
            };
            const plan = await saveTour(draft);
            let stop = await tx.tourStop.findFirstOrThrow({
              where: { tourId: plan.id },
            });
            expect(stop).toMatchObject({
              latitude: null,
              longitude: null,
              address: "",
              position: 0,
            });
            const located = {
              ...draft,
              stops: [
                {
                  ...draft.stops[0],
                  name: "Entrada del museo",
                  address: "Junto a la entrada principal",
                  latitude: 6.2525,
                  longitude: -75.5686,
                },
              ],
            };
            await saveTour(located, plan.id);
            stop = await tx.tourStop.findFirstOrThrow({
              where: { tourId: plan.id },
            });
            expect(stop).toMatchObject(located.stops[0]);
            expect(
              await tx.tourStop.count({ where: { tourId: plan.id } }),
            ).toBe(1);
            const multi = [
              located.stops[0],
              {
                ...located.stops[0],
                name: "Parada dos",
                latitude: 6.253,
                longitude: -75.57,
                address: "Segunda dirección",
              },
              {
                ...located.stops[0],
                name: "Parada tres",
                latitude: 6.255,
                longitude: -75.58,
                address: "Tercera dirección",
              },
            ];
            await saveTour({ ...located, stops: multi }, plan.id);
            const reopened = await tx.tourStop.findMany({
              where: { tourId: plan.id },
              orderBy: { position: "asc" },
            });
            expect(reopened).toMatchObject(multi);
            const reordered = [multi[2], multi[0], multi[1]];
            await saveTour({ ...located, stops: reordered }, plan.id);
            expect(
              await tx.tourStop.findMany({
                where: { tourId: plan.id },
                orderBy: { position: "asc" },
              }),
            ).toMatchObject(reordered);
            await saveTour(
              {
                ...located,
                stops: [
                  { ...located.stops[0], latitude: null, longitude: null },
                ],
              },
              plan.id,
            );
            stop = await tx.tourStop.findFirstOrThrow({
              where: { tourId: plan.id },
            });
            expect(stop).toMatchObject({
              name: "Entrada del museo",
              address: "Junto a la entrada principal",
              latitude: null,
              longitude: null,
            });
            await expect(
              changeStatus(plan.id, "PUBLISHED"),
            ).rejects.toMatchObject({ name: "ZodError" });
            m.actor.mockResolvedValue({
              id: "other",
              provider: { id: "other" },
            });
            await expect(saveTour(located, plan.id)).rejects.toMatchObject({
              status: 404,
            });
            throw rollback;
          },
          { timeout: 15000 },
        ),
      ).rejects.toBe(rollback);
      expect(await client.user.count({ where: { id: userId } })).toBe(0);
    } finally {
      await client.$disconnect();
    }
  },
);
