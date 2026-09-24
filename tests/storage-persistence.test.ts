import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import sharp from "sharp";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient, type Prisma } from "@/generated/prisma/client";

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({
  actor: vi.fn(),
  db: vi.fn(),
  ownerPrefix: "",
  failPut: false,
  failTransaction: false,
  real: process.env.MAPPINDO_STORAGE_R2_TEST === "1",
  objects: new Map<string, Buffer>(),
  tracked: new Set<string>(),
  putCount: 0,
}));
vi.mock("@/modules/auth/authorization", () => ({
  actor: state.actor,
  providerActor: state.actor,
}));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: state.db }));
vi.mock("@/modules/storage/s3", async (original) => {
  const actual = await original<typeof import("@/modules/storage/s3")>();
  const owned = (key: string) => {
    if (!state.ownerPrefix || !key.split("/").includes(state.ownerPrefix)) {
      throw new Error("Storage fixture refused a non-owned object key");
    }
  };
  return {
    ...actual,
    readPending: async (key: string, mime: string, size: number) => {
      owned(key);
      if (state.real) return actual.readPending(key, mime, size);
      const value = state.objects.get(`private:${key}`);
      if (!value || value.length !== size)
        throw new Error("Missing fixture bytes");
      return value;
    },
    put: async (
      key: string,
      body: Buffer,
      mime: string,
      privateFile: boolean,
    ) => {
      owned(key);
      const identity = `${privateFile ? "private" : "public"}:${key}`;
      state.tracked.add(identity);
      if (state.failPut && !privateFile) {
        state.failPut = false;
        throw new Error("Controlled fixture storage failure");
      }
      state.putCount++;
      if (state.real) await actual.put(key, body, mime, privateFile);
      state.objects.set(identity, body);
    },
    remove: async (key: string, privateFile: boolean) => {
      owned(key);
      const identity = `${privateFile ? "private" : "public"}:${key}`;
      state.tracked.add(identity);
      if (state.real) await actual.remove(key, privateFile);
      state.objects.delete(identity);
    },
  };
});

import { POST as createUpload } from "@/app/api/uploads/route";
import { POST as completeUpload } from "@/app/api/uploads/[id]/complete/route";
import { put, remove, publicImage } from "@/modules/storage/s3";
import { saveTour } from "@/modules/tours/service";
import { blankPlan } from "@/modules/tours/wizard";
import {
  S3Client,
  HeadObjectCommand,
  GetObjectCommand,
} from "@aws-sdk/client-s3";

describe.skipIf(process.env.MAPPINDO_STORAGE_DB_TEST !== "1")(
  "isolated media persistence and recovery",
  () => {
    let db: PrismaClient;
    let reload: PrismaClient;
    let userId: string;
    let tourId: string;
    let source: Buffer;
    let previous: Buffer;
    const prefix = `media-e1b-${crypto.randomUUID()}`;
    const origin = "http://localhost:3000";
    const draft = {
      ...blankPlan,
      name: "Media recovery fixture",
      city: "Bogotá",
      stops: [
        {
          ...blankPlan.stops[0],
          name: "Punto elegido manualmente",
          address: "Calle 64 # 4a - 85, Bogotá (selección manual)",
          latitude: 4.64928,
          longitude: -74.06384,
        },
      ],
    };
    const s3 = () =>
      new S3Client({
        endpoint: process.env.S3_ENDPOINT,
        region: process.env.S3_REGION,
        credentials: {
          accessKeyId: process.env.S3_ACCESS_KEY_ID!,
          secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
        },
        forcePathStyle: true,
        requestChecksumCalculation: "WHEN_REQUIRED",
      });
    const storedBytes = async (key: string) => {
      if (!state.real) return state.objects.get(`public:${key}`);
      const result = await s3().send(
        new GetObjectCommand({
          Bucket: process.env.S3_PUBLIC_BUCKET,
          Key: key,
        }),
      );
      return Buffer.from(await result.Body!.transformToByteArray());
    };
    beforeAll(async () => {
      const url = new URL(process.env.DATABASE_URL!);
      expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
      expect(url.pathname).toMatch(/^\/mappindo_e1b_test_[a-z0-9_]+$/);
      expect(process.env.NODE_ENV).toBe("test");
      vi.stubEnv("APP_ORIGIN", origin);
      if (!state.real) {
        for (const [key, value] of Object.entries({
          S3_ENDPOINT: "https://storage.example.test",
          S3_REGION: "auto",
          S3_ACCESS_KEY_ID: "offline-test-key",
          S3_SECRET_ACCESS_KEY: "offline-test-secret",
          S3_PUBLIC_BUCKET: "fixture-public",
          S3_PRIVATE_BUCKET: "fixture-private",
          S3_PUBLIC_ORIGIN: "https://photos.example.test",
        }))
          vi.stubEnv(key, value);
      }
      db = new PrismaClient({
        adapter: new PrismaPg({ connectionString: url.toString(), max: 2 }),
      });
      reload = new PrismaClient({
        adapter: new PrismaPg({ connectionString: url.toString(), max: 1 }),
      });
      userId = (
        await db.user.create({
          data: {
            id: prefix,
            email: `${prefix}@example.test`,
            name: "Disposable media fixture",
          },
        })
      ).id;
      const provider = await db.providerProfile.create({
        data: {
          id: `${prefix}-provider`,
          userId,
          type: "LOCAL_HOST",
          displayName: "Disposable media fixture",
          city: "Bogotá",
          bio: "",
          languages: ["es"],
        },
      });
      state.ownerPrefix = provider.id;
      state.actor.mockImplementation(async () => ({
        ...(await db.user.findUniqueOrThrow({ where: { id: userId } })),
        provider,
        roles: [{ role: "PROVIDER" }],
      }));
      state.db.mockReturnValue(
        new Proxy(db, {
          get(target, key) {
            if (key === "$transaction")
              return (
                callback: (tx: Prisma.TransactionClient) => Promise<unknown>,
              ) =>
                target.$transaction(async (tx) => {
                  const result = await callback(tx);
                  if (state.failTransaction) {
                    state.failTransaction = false;
                    throw new Error("Controlled fixture rollback");
                  }
                  return result;
                });
            return Reflect.get(target, key);
          },
        }),
      );
      await db.tourCategory.upsert({
        where: { id: blankPlan.categoryId },
        create: { id: blankPlan.categoryId, name: "Media fixture" },
        update: {},
      });
      tourId = (await saveTour(draft)).id;
      source = await sharp({
        create: {
          width: 128,
          height: 96,
          channels: 4,
          background: "#00cbd480",
        },
      })
        .png()
        .toBuffer();
      previous = await sharp({
        create: {
          width: 128,
          height: 96,
          channels: 4,
          background: "#ffffff80",
        },
      })
        .webp()
        .toBuffer();
    });
    afterAll(async () => {
      state.failPut = state.failTransaction = false;
      const cleanupErrors: string[] = [];
      for (const identity of state.tracked) {
        const colon = identity.indexOf(":");
        const key = identity.slice(colon + 1);
        const privateFile = identity.startsWith("private:");
        try {
          await remove(key, privateFile);
          if (state.real) {
            await expect(
              s3().send(
                new HeadObjectCommand({
                  Bucket: privateFile
                    ? process.env.S3_PRIVATE_BUCKET
                    : process.env.S3_PUBLIC_BUCKET,
                  Key: key,
                }),
              ),
            ).rejects.toMatchObject({ $metadata: { httpStatusCode: 404 } });
          }
        } catch {
          cleanupErrors.push(identity);
        }
      }
      if (db && userId) {
        await db.uploadIntent.deleteMany({ where: { ownerId: userId } });
        if (tourId) {
          await db.tourImage.deleteMany({ where: { tourId } });
          await db.tourStop.deleteMany({ where: { tourId } });
          await db.tour.delete({ where: { id: tourId } });
        }
        await db.providerProfile.deleteMany({ where: { userId } });
        await db.user.delete({ where: { id: userId } });
        expect(await db.user.count({ where: { id: userId } })).toBe(0);
      }
      await reload?.$disconnect();
      await db?.$disconnect();
      vi.unstubAllEnvs();
      expect(
        cleanupErrors,
        "Only generated fixture object keys could require cleanup",
      ).toEqual([]);
      console.log(
        `Media QA: ${state.real ? "real R2" : "offline storage"}; ${state.tracked.size} generated object keys cleaned; fixture account and plan removed.`,
      );
    }, 120000);

    const intent = async (kind: "AVATAR" | "COVER" | "PHOTO") => {
      const response = await createUpload(
        new Request(`${origin}/api/uploads`, {
          method: "POST",
          headers: { origin, "content-type": "application/json" },
          body: JSON.stringify({
            kind,
            tourId: kind === "PHOTO" ? tourId : undefined,
            name: "synthetic.png",
            mimeType: "image/png",
            sizeBytes: source.length,
            description: "Synthetic recovery fixture",
          }),
        }),
      );
      expect(response.status).toBe(200);
      const data = await response.json();
      const row = await db.uploadIntent.findUniqueOrThrow({
        where: { id: data.id },
      });
      await put(row.temporaryKey, source, "image/png", true);
      return row;
    };
    const complete = (id: string) =>
      completeUpload(
        new Request(`${origin}/api/uploads/${id}/complete`, {
          method: "POST",
          headers: { origin },
        }),
        { params: Promise.resolve({ id }) },
      );
    const savedKey = async (kind: string) =>
      kind === "PHOTO"
        ? (
            await reload.tourImage.findUniqueOrThrow({
              where: { tourId_position: { tourId, position: 0 } },
            })
          ).objectKey
        : (await reload.user.findUniqueOrThrow({ where: { id: userId } }))[
            kind === "AVATAR" ? "photoKey" : "coverKey"
          ];

    it.each(
      (["AVATAR", "COVER", "PHOTO"] as const).flatMap((kind) =>
        (["put", "transaction"] as const).map((failure) => ({ kind, failure })),
      ),
    )(
      "$kind keeps the previous photo after $failure failure, retries and persists after reopening",
      async ({ kind, failure }) => {
        const oldKey = `${kind.toLowerCase()}/${state.ownerPrefix}/previous-${crypto.randomUUID()}.webp`;
        await put(oldKey, previous, "image/webp", false);
        if (kind === "PHOTO")
          await db.tourImage.upsert({
            where: { tourId_position: { tourId, position: 0 } },
            create: {
              tourId,
              position: 0,
              objectKey: oldKey,
              alt: "Previous fixture",
            },
            update: { objectKey: oldKey },
          });
        else
          await db.user.update({
            where: { id: userId },
            data:
              kind === "AVATAR"
                ? { photoKey: oldKey, avatarMode: "CUSTOM" }
                : { coverKey: oldKey, coverMode: "CUSTOM" },
          });

        const cancelled = await intent(kind);
        // Selecting/preparing without completing must not replace the live picture.
        expect(await savedKey(kind)).toBe(oldKey);
        await remove(cancelled.temporaryKey, true);
        expect(
          (
            await db.uploadIntent.findUniqueOrThrow({
              where: { id: cancelled.id },
            })
          ).completedAt,
        ).toBeNull();

        const failed = await intent(kind);
        state.failPut = failure === "put";
        state.failTransaction = failure === "transaction";
        expect((await complete(failed.id)).status).toBe(500);
        expect(await savedKey(kind)).toBe(oldKey);
        expect(await storedBytes(oldKey)).toEqual(previous);
        expect(
          (
            await db.uploadIntent.findUniqueOrThrow({
              where: { id: failed.id },
            })
          ).completedAt,
        ).toBeNull();

        const retried = await intent(kind);
        const completed = await complete(retried.id);
        expect(completed.status).toBe(200);
        const result = await completed.json();
        const recorded = await db.uploadIntent.findUniqueOrThrow({
          where: { id: retried.id },
        });
        expect(recorded.completedAt).toBeInstanceOf(Date);
        expect(result.url).toBe(publicImage(recorded.objectKey!));
        if (kind === "PHOTO")
          await saveTour({ ...draft, coverUploadId: retried.id }, tourId);
        expect(await savedKey(kind)).toBe(recorded.objectKey);
        const metadata = await sharp(
          await storedBytes(recorded.objectKey!),
        ).metadata();
        expect(metadata).toMatchObject({
          format: "webp",
          width: 128,
          height: 96,
          hasAlpha: true,
        });
        if (kind === "AVATAR")
          expect(
            (
              await reload.providerProfile.findUniqueOrThrow({
                where: { id: state.ownerPrefix },
              })
            ).photoKey,
          ).toBe(recorded.objectKey);
        if (kind === "PHOTO")
          expect(
            await reload.tourStop.findFirstOrThrow({
              where: { tourId },
              orderBy: { position: "asc" },
            }),
          ).toMatchObject(draft.stops[0]);
        const putsBeforeRepeat = state.putCount;
        expect((await complete(retried.id)).status).toBe(200);
        expect(state.putCount).toBe(putsBeforeRepeat);
      },
      120000,
    );
  },
);
