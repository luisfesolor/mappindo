import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { assertDevelopmentSeed, homePaginationPlans } from "./seed-development";

if (process.env.MAPPINDO_CLEAN_HOME_DEMO !== "1")
  throw new Error(
    "Set MAPPINDO_CLEAN_HOME_DEMO=1 to remove the six Home fixtures.",
  );
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required");
assertDevelopmentSeed(process.env.NODE_ENV, process.env.DATABASE_URL);

const ids = homePaginationPlans.map(
  (plan) => `dev-seed-home-20260923-${plan.key}`,
);
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  const rows = await db.tour.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      _count: {
        select: {
          bookings: true,
          departures: true,
          images: true,
          savedBy: true,
          sponsorships: true,
        },
      },
    },
  });
  if (rows.some((row) => Object.values(row._count).some(Boolean)))
    throw new Error("Fixture has dependent data. Review it before cleanup.");
  await db.$transaction(async (tx) => {
    await tx.tourStop.deleteMany({ where: { tourId: { in: ids } } });
    await tx.tour.deleteMany({ where: { id: { in: ids } } });
  });
  console.log(
    `Removed ${rows.length} Home demo plans from the local database.`,
  );
} finally {
  await db.$disconnect();
}
