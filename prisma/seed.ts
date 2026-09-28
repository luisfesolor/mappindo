import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { readFile } from "node:fs/promises";
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL required");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});
try {
  for (const key of ["USER_TERMS", "PRIVACY_POLICY", "PROVIDER_TERMS", "RISK_ACKNOWLEDGEMENT"] as const) {
    const id = `legal-r02-${key.toLowerCase()}`;
    const body = await readFile(new URL(`./legal-r02/${key}.md`, import.meta.url), "utf8");
    const title = body.split("\n", 1)[0].replace(/^# /, "");
    if (!await db.legalDocumentVersion.findUnique({ where: { id } })) {
      await db.legalDocumentVersion.create({ data: {
        id, documentKey: key, title, revisionLabel: "R02", body, status: "DRAFT",
      } });
    }
  }
  if (
    process.env.MAPPINDO_SEED_DEMO === "1" ||
    process.env.MAPPINDO_SEED_HOME_PAGINATION === "1"
  ) {
    const { assertDevelopmentSeed } = await import("./seed-development");
    assertDevelopmentSeed(process.env.NODE_ENV, process.env.DATABASE_URL);
  }
  for (const [id, name, sortOrder] of [
    ["culture", "Cultura e historia", 10],
    ["food", "Gastronomía", 20],
    ["nightlife", "Cerveza y noche", 30],
    ["nature", "Naturaleza", 40],
    ["art", "Arte y creatividad", 50],
    ["coffee", "Café", 60],
  ] as const)
    await db.tourCategory.upsert({
      where: { id },
      update: {},
      create: { id, name, sortOrder },
    });
  for (const [id, name, sortOrder] of [
    ["bogota", "Bogotá", 10],
    ["medellin", "Medellín", 20],
    ["cartagena", "Cartagena", 30],
    ["cali", "Cali", 40],
    ["santa-marta", "Santa Marta", 50],
  ] as const)
    await db.operatingCity.upsert({
      where: { id },
      update: {},
      create: { id, name, slug: id, sortOrder },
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
