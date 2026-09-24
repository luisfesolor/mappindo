import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { execFileSync } from "node:child_process";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

describe.skipIf(process.env.MAPPINDO_CATALOG_DB_TEST !== "1")(
  "isolated finalized upload audit",
  () => {
    let db: PrismaClient;
    let providerId: string;
    const id = `orphan-audit-${crypto.randomUUID()}`;
    const keys = {
      orphan: `tours/${id}/orphan.webp`,
      preserved: `avatars/${id}/preserved.webp`,
      document: `verification/${id}/document.pdf`,
      image: `tours/${id}/live.webp`,
    };
    beforeAll(async () => {
      const url = new URL(process.env.DATABASE_URL!);
      expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
      expect(url.pathname).toMatch(/^\/mappindo_e1b_test_[a-z0-9_]+$/);
      db = new PrismaClient({
        adapter: new PrismaPg({ connectionString: url.toString(), max: 2 }),
      });
      await db.user.create({
        data: {
          id,
          name: "Audit fixture",
          email: `${id}@example.test`,
          photoKey: keys.preserved,
          avatarMode: "PRESET",
        },
      });
      providerId = (
        await db.providerProfile.create({
          data: {
            userId: id,
            type: "LOCAL_HOST",
            displayName: "Audit fixture",
            city: "Bogotá",
            bio: "",
            languages: ["es"],
            photoKey: keys.preserved,
          },
        })
      ).id;
      await db.tourCategory.create({ data: { id, name: "Fixture" } });
      const tour = await db.tour.create({
        data: {
          providerId,
          categoryId: id,
          slug: id,
          city: "Bogotá",
          citySlug: "bogota",
          name: "Audit fixture",
          description: "",
          durationMinutes: 60,
          priceCop: 10000,
          minGuests: 1,
          maxGuests: 6,
          languages: ["es"],
          includes: "",
          excludes: "",
          recommendations: "",
          cancellationPolicy: "",
        },
      });
      await db.tourImage.create({
        data: {
          tourId: tour.id,
          objectKey: keys.image,
          alt: "Fixture",
          position: 0,
        },
      });
      const verification = await db.providerVerification.create({
        data: { providerId, kind: "IDENTITY" },
      });
      await db.verificationDocument.create({
        data: {
          verificationId: verification.id,
          objectKey: keys.document,
          mimeType: "application/pdf",
          sizeBytes: 10,
        },
      });
      for (const [kind, objectKey] of Object.entries(keys)) {
        await db.uploadIntent.create({
          data: {
            ownerId: id,
            providerId,
            kind: kind === "document" ? "IDENTITY" : "PHOTO",
            originalName: "fixture",
            description: "",
            mimeType: "image/webp",
            sizeBytes: 10,
            temporaryKey: `pending/${id}/${kind}`,
            objectKey,
            expiresAt: new Date("2026-09-01"),
            completedAt: new Date("2026-09-01"),
          },
        });
      }
    });
    afterAll(async () => {
      await db?.$disconnect();
    });
    it("lists only the old unreferenced key, preserving preset photo, tour image and private document", () => {
      const output = execFileSync(
        process.execPath,
        ["node_modules/tsx/dist/cli.mjs", "prisma/audit-finalized-uploads.ts"],
        {
          env: { ...process.env, DOTENV_CONFIG_QUIET: "true" },
          encoding: "utf8",
        },
      );
      expect(output).toContain(keys.orphan);
      expect(output).not.toContain(keys.preserved);
      expect(output).not.toContain(keys.document);
      expect(output).not.toContain(keys.image);
    });
  },
);
