import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  update: vi.fn(),
  updateMany: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ actor: mocks.actor }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: () => ({ user: { update: mocks.update, updateMany: mocks.updateMany } }),
}));
import { POST } from "@/app/api/profile/avatar/route";
import { avatarIds } from "@/modules/auth/avatars";

const ownKey = "avatars/current-user/photo.webp";
let record: {
  avatarPresetId: string;
  avatarMode: string;
  photoKey: string | null;
};
function select(body: object) {
  return POST(
    new Request("http://localhost:3000/api/profile/avatar", {
      method: "POST",
      headers: {
        origin: "http://localhost:3000",
        "content-type": "application/json",
      },
      body: JSON.stringify(body),
    }),
  );
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  record = {
    avatarPresetId: avatarIds[0],
    avatarMode: "CUSTOM",
    photoKey: ownKey,
  };
  mocks.actor.mockResolvedValue({ id: "current-user" });
  mocks.update.mockImplementation(async ({ data }) => {
    Object.assign(record, data);
    return record;
  });
  mocks.updateMany.mockImplementation(async ({ where, data }) => {
    if (where.id !== "current-user" || !record.photoKey) return { count: 0 };
    Object.assign(record, data);
    return { count: 1 };
  });
});

it("keeps the last own photo through preset selection and reactivates it without an upload", async () => {
  expect((await select({ avatarPresetId: avatarIds[1] })).status).toBe(200);
  expect(record).toEqual({
    avatarPresetId: avatarIds[1],
    avatarMode: "PRESET",
    photoKey: ownKey,
  });
  expect((await select({ usePhoto: true })).status).toBe(200);
  expect(record).toEqual({
    avatarPresetId: avatarIds[1],
    avatarMode: "CUSTOM",
    photoKey: ownKey,
  });
  expect(mocks.updateMany).toHaveBeenCalledWith({
    where: { id: "current-user", photoKey: { not: null } },
    data: { avatarMode: "CUSTOM" },
  });
});

it("activates an existing photo from a preset and does not create a replacement", async () => {
  record.avatarMode = "PRESET";
  expect((await select({ usePhoto: true })).status).toBe(200);
  expect(record.photoKey).toBe(ownKey);
  expect(mocks.update).not.toHaveBeenCalled();
});

it("rejects reactivation after explicit deletion without changing the preset", async () => {
  record = {
    avatarPresetId: avatarIds[2],
    avatarMode: "PRESET",
    photoKey: null,
  };
  expect((await select({ usePhoto: true })).status).toBe(409);
  expect(record).toEqual({
    avatarPresetId: avatarIds[2],
    avatarMode: "PRESET",
    photoKey: null,
  });
});
