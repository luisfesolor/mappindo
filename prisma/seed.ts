import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  if (
    process.env.MAPPINDO_SEED_DEMO === "1" ||
    process.env.MAPPINDO_SEED_HOME_PAGINATION === "1"
  ) {
    const { assertDevelopmentSeed } = await import("./seed-development");
    assertDevelopmentSeed(process.env.NODE_ENV, process.env.DATABASE_URL);
  }
  for (const [id, name] of [
    ["culture", "Cultura e historia"],
    ["food", "Gastronomía"],
    ["nature", "Naturaleza"],
    ["art", "Arte y creatividad"],
    ["nightlife", "Cerveza y noche"],
    ["coffee", "Café"],
  ])
    await db.tourCategory.upsert({
      where: { id },
      update: { name },
      create: { id, name },
    });
  if (process.env.MAPPINDO_SEED_HOME_PAGINATION === "1") {
    const { seedHomePagination } = await import("./seed-development");
    await seedHomePagination(db);
  } else if (process.env.MAPPINDO_SEED_DEMO === "1") {
    const { seedDevelopment } = await import("./seed-development");
    await seedDevelopment(db);
  }
} finally {
  await db.$disconnect();
}
