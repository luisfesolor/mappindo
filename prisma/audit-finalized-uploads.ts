import "dotenv/config";
import { PrismaClient } from "../src/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { unreferencedFinalizedKeys } from "../src/modules/storage/orphan-audit";

// Read-only inventory. This script has no R2 client and no delete mode.
const args = process.argv.slice(2);
if (args.some((arg) => !/^--min-age-hours=\d+$/.test(arg)))
  throw new Error(
    "Only --min-age-hours=N is supported; this audit never deletes",
  );
const age = Number(
  args.find((arg) => arg.startsWith("--min-age-hours="))?.split("=")[1] ?? 168,
);
if (!Number.isSafeInteger(age) || age < 24)
  throw new Error("Minimum age must be at least 24 hours");
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL missing");
const cutoff = new Date(Date.now() - age * 60 * 60 * 1000);
const origin = process.env.S3_PUBLIC_ORIGIN?.replace(/\/$/, "");
if (!origin)
  throw new Error("S3_PUBLIC_ORIGIN is required to check URL references");
const db = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 2 }),
});
const publicUrl = (key: string) =>
  origin ? `${origin}/${key.split("/").map(encodeURIComponent).join("/")}` : "";

try {
  let cursor: string | undefined;
  let inspected = 0;
  let candidates = 0;
  do {
    const intents = await db.uploadIntent.findMany({
      where: { completedAt: { lt: cutoff }, objectKey: { not: null } },
      select: { id: true, objectKey: true, completedAt: true },
      orderBy: { id: "asc" },
      take: 250,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    if (!intents.length) break;
    cursor = intents.at(-1)!.id;
    inspected += intents.length;
    const keys = intents.flatMap((item) =>
      item.objectKey ? [item.objectKey] : [],
    );
    const urls = keys.map(publicUrl).filter(Boolean);
    const [
      users,
      providers,
      images,
      documents,
      sponsors,
      toursByUrl,
      providersByUrl,
      usersByUrl,
    ] = await Promise.all([
      db.user.findMany({
        where: { OR: [{ photoKey: { in: keys } }, { coverKey: { in: keys } }] },
        select: { photoKey: true, coverKey: true },
      }),
      db.providerProfile.findMany({
        where: { photoKey: { in: keys } },
        select: { photoKey: true },
      }),
      db.tourImage.findMany({
        where: { objectKey: { in: keys } },
        select: { objectKey: true },
      }),
      db.verificationDocument.findMany({
        where: { objectKey: { in: keys } },
        select: { objectKey: true },
      }),
      db.sponsorshipAsset.findMany({
        where: { objectKey: { in: keys } },
        select: { objectKey: true },
      }),
      db.tour.findMany({
        where: { coverPhotoUrl: { in: urls } },
        select: { coverPhotoUrl: true },
      }),
      db.providerProfile.findMany({
        where: { photoUrl: { in: urls } },
        select: { photoUrl: true },
      }),
      db.user.findMany({
        where: { image: { in: urls } },
        select: { image: true },
      }),
    ]);
    const live = new Set(
      [
        ...users.flatMap((row) => [row.photoKey, row.coverKey]),
        ...providers.map((row) => row.photoKey),
        ...images.map((row) => row.objectKey),
        ...documents.map((row) => row.objectKey),
        ...sponsors.map((row) => row.objectKey),
      ].filter((key): key is string => !!key),
    );
    const liveUrls = new Set([
      ...toursByUrl.map((row) => row.coverPhotoUrl),
      ...providersByUrl.map((row) => row.photoUrl),
      ...usersByUrl.map((row) => row.image),
    ]);
    for (const key of keys) if (liveUrls.has(publicUrl(key))) live.add(key);
    for (const key of unreferencedFinalizedKeys(intents, live, cutoff)) {
      // Key only; never emit document bytes, signed URLs, credentials or user data.
      console.log(key);
      candidates++;
    }
    if (intents.length < 250) break;
  } while (cursor);
  console.error(
    `Dry-run: ${inspected} finalized upload receipts inspected; ${candidates} candidate keys. No R2 changes.`,
  );
} finally {
  await db.$disconnect();
}
