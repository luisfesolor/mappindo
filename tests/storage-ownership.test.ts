import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  findFirst: vi.fn(),
  update: vi.fn(),
  transaction: vi.fn(),
  readPending: vi.fn(),
  put: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ actor: mocks.actor }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: () => ({
    uploadIntent: { findFirst: mocks.findFirst },
    user: { update: mocks.update },
    $transaction: mocks.transaction,
  }),
}));
vi.mock("@/modules/storage/s3", () => ({
  readPending: mocks.readPending,
  put: mocks.put,
  remove: mocks.remove,
  publicImage: vi.fn(),
  presignUpload: vi.fn(),
}));
import { POST as complete } from "@/app/api/uploads/[id]/complete/route";
import { DELETE as removePhoto } from "@/app/api/uploads/route";

beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  mocks.actor.mockResolvedValue({
    id: "current-user",
    provider: null,
    roles: [],
    photoKey: "avatars/current-user/photo.webp",
    coverKey: "covers/current-user/cover.webp",
  });
  mocks.update.mockResolvedValue({});
  mocks.remove.mockResolvedValue(undefined);
  mocks.transaction.mockImplementation(async (callback) =>
    callback({ user: { update: mocks.update } }),
  );
});
afterEach(() => vi.unstubAllEnvs());

it("cannot complete another user's upload or remove its temporary object", async () => {
  const otherIntent = { id: "other-upload", ownerId: "other-user" };
  mocks.findFirst.mockImplementation(async ({ where }) =>
    where.id === otherIntent.id &&
    (!where.ownerId || where.ownerId === otherIntent.ownerId)
      ? otherIntent
      : null,
  );
  const response = await complete(
    new Request("http://localhost:3000/api/uploads/other-upload/complete", {
      method: "POST",
      headers: { origin: "http://localhost:3000" },
    }),
    { params: Promise.resolve({ id: otherIntent.id }) },
  );
  expect(response.status).toBe(404);
  expect(mocks.readPending).not.toHaveBeenCalled();
  expect(mocks.put).not.toHaveBeenCalled();
  expect(mocks.remove).not.toHaveBeenCalled();
  expect(mocks.transaction).not.toHaveBeenCalled();
});

it.each([
  ["AVATAR", "avatars/current-user/photo.webp"],
  ["COVER", "covers/current-user/cover.webp"],
])(
  "deleting %s ignores client-supplied ownership and object keys",
  async (kind, ownKey) => {
    const response = await removePhoto(
      new Request("http://localhost:3000/api/uploads", {
        method: "DELETE",
        headers: {
          origin: "http://localhost:3000",
          "content-type": "application/json",
        },
        body: JSON.stringify({
          kind,
          ownerId: "other-user",
          objectKey: "avatars/other-user/photo.webp",
          tourId: "other-tour",
        }),
      }),
    );
    expect(response.status).toBe(200);
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith({
      where: { id: "current-user" },
      data:
        kind === "COVER"
          ? { coverKey: null, coverMode: "PRESET" }
          : { photoKey: null, image: null, avatarMode: "PRESET" },
    });
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(ownKey, false);
  },
);
