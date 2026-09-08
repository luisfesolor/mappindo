import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  for (const [id, name] of [
    ["culture", "Cultura e historia"],
    ["food", "Gastronomía"],
    ["nature", "Naturaleza"],
    ["art", "Arte y creatividad"],
  ])
    await db.tourCategory.upsert({
      where: { id },
      update: { name },
      create: { id, name },
    });
} finally {
  await db.$disconnect();
}
