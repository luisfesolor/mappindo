import { expect, it } from "vitest";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import {
  assertDevelopmentSeed,
  homePaginationPlans,
  seedHomePagination,
} from "../prisma/seed-development";
import { categoryIds } from "@/modules/tours/categories";

it("defines exactly six distinct, labeled local Home fixtures with existing assets and categories", () => {
  expect(homePaginationPlans).toHaveLength(6);
  expect(new Set(homePaginationPlans.map((plan) => plan.key)).size).toBe(6);
  for (const plan of homePaginationPlans) {
    expect(plan.name).toContain("[DEMO]");
    expect(plan.stops).toHaveLength(2);
    for (const [latitude, longitude] of plan.stops) {
      expect(Number.isFinite(latitude) && Math.abs(latitude) <= 90).toBe(true);
      expect(Number.isFinite(longitude) && Math.abs(longitude) <= 180).toBe(true);
      expect(latitude).toBeGreaterThan(4.5);
      expect(latitude).toBeLessThan(4.8);
      expect(longitude).toBeGreaterThan(-74.2);
      expect(longitude).toBeLessThan(-74);
    }
    expect(categoryIds).toContain(plan.categoryId);
    expect(
      existsSync(resolve("public/demo/plans", `${plan.cover}-photo.webp`)),
    ).toBe(true);
  }
});

it.skipIf(process.env.MAPPINDO_RUN_SEED_TEST !== "1")(
  "repairs only the six Home demo stops and remains idempotent in isolated PostgreSQL",
  async () => {
    const db = new PrismaClient({
      adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
    });
    const ids = homePaginationPlans.map(
      (plan) => `dev-seed-home-20260923-${plan.key}`,
    );
    const previousTours = await db.tour.findMany({
      where: { id: { in: ids } },
      include: { stops: true },
    });
    const previousTourIds = new Set(previousTours.map((tour) => tour.id));
    const createdTourIds = ids.filter((id) => !previousTourIds.has(id));
    const createdProviderIds: string[] = [];
    const createdUserIds: string[] = [];
    const createdCategoryIds: string[] = [];
    try {
      for (const id of categoryIds) {
        if (await db.tourCategory.findUnique({ where: { id } })) continue;
        await db.tourCategory.create({ data: { id, name: id } });
        createdCategoryIds.push(id);
      }
      for (const [key, type] of [
        ["ana", "LOCAL_HOST"],
        ["martin", "PROFESSIONAL_GUIDE"],
      ] as const) {
        // The development seed requires these provider IDs. Create them only
        // when absent, with user identities reserved for this test.
        const providerId = `dev-seed-provider-${key}`;
        if (await db.providerProfile.findUnique({ where: { id: providerId } }))
          continue;
        const userId = `home-demo-seed-test-user-${key}`;
        await db.user.create({
          data: {
            id: userId,
            name: key,
            email: `home-demo-seed-test-${key}@example.test`,
          },
        });
        createdUserIds.push(userId);
        await db.providerProfile.create({
          data: {
            id: providerId,
            userId,
            type,
            displayName: key,
            city: "Bogotá",
            bio: "Fixture aislado",
            languages: ["es"],
          },
        });
        createdProviderIds.push(providerId);
      }
      await seedHomePagination(db);
      await db.tourStop.update({
        where: { tourId_position: { tourId: ids[0], position: 0 } },
        data: { latitude: null, longitude: null },
      });
      await seedHomePagination(db);
      const snapshot = await db.tour.findMany({
        where: { id: { in: ids } },
        orderBy: { id: "asc" },
        include: { stops: { orderBy: { position: "asc" } } },
      });
      expect(snapshot).toHaveLength(6);
      for (const plan of snapshot) {
        expect(plan.status).toBe("PUBLISHED");
        expect(plan.stops).toHaveLength(2);
        expect(plan.stops.map((stop) => stop.position)).toEqual([0, 1]);
        expect(plan.stops[0].name).toMatch(/^Encuentro en /);
        for (const [position, stop] of plan.stops.entries()) {
          const source = homePaginationPlans.find(
            (fixture) => plan.id === `dev-seed-home-20260923-${fixture.key}`,
          )!;
          expect([stop.latitude, stop.longitude]).toEqual(
            source.stops[position],
          );
          expect(Number.isFinite(stop.latitude)).toBe(true);
          expect(Number.isFinite(stop.longitude)).toBe(true);
          expect(Math.abs(stop.latitude!)).toBeLessThanOrEqual(90);
          expect(Math.abs(stop.longitude!)).toBeLessThanOrEqual(180);
        }
      }
      await seedHomePagination(db);
      expect(
        await db.tour.findMany({
          where: { id: { in: ids } },
          orderBy: { id: "asc" },
          include: { stops: { orderBy: { position: "asc" } } },
        }),
      ).toEqual(snapshot);
    } finally {
      try {
        await db.tour.deleteMany({ where: { id: { in: createdTourIds } } });
        for (const tour of previousTours) {
          const originalStops = new Set(tour.stops.map((stop) => stop.id));
          await db.tourStop.deleteMany({
            where: { tourId: tour.id, id: { notIn: [...originalStops] } },
          });
          for (const stop of tour.stops)
            await db.tourStop.update({
              where: { id: stop.id },
              data: { latitude: stop.latitude, longitude: stop.longitude },
            });
        }
        await db.providerProfile.deleteMany({
          where: { id: { in: createdProviderIds } },
        });
        await db.user.deleteMany({ where: { id: { in: createdUserIds } } });
        await db.tourCategory.deleteMany({
          where: { id: { in: createdCategoryIds } },
        });
      } finally {
        await db.$disconnect();
      }
    }
  },
  30000,
);

it("refuses a production or remote seed target", () => {
  expect(() =>
    assertDevelopmentSeed("production", "postgresql://localhost/mappindo"),
  ).toThrow();
  expect(() =>
    assertDevelopmentSeed(
      "development",
      "postgresql://db.example.test/mappindo",
    ),
  ).toThrow();
  expect(() =>
    assertDevelopmentSeed("development", "postgresql://localhost/mappindo"),
  ).not.toThrow();
});
