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
import { POST } from "@/app/api/profile/cover/route";
import { coverIds } from "@/modules/auth/covers";

const ownKey = "covers/current-user/cover.webp";
let record: {
  coverPresetId: string;
  coverMode: string;
  coverKey: string | null;
};
function select(body: object) {
  return POST(
    new Request("http://localhost:3000/api/profile/cover", {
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
    coverPresetId: coverIds[0],
    coverMode: "CUSTOM",
    coverKey: ownKey,
  };
  mocks.actor.mockResolvedValue({ id: "current-user" });
  mocks.update.mockImplementation(async ({ data }) => {
    Object.assign(record, data);
    return record;
  });
  mocks.updateMany.mockImplementation(async ({ where, data }) => {
    if (where.id !== "current-user" || !record.coverKey) return { count: 0 };
    Object.assign(record, data);
    return { count: 1 };
  });
});

it("keeps the uploaded cover through a preset and reactivates it without an upload", async () => {
  expect((await select({ coverPresetId: coverIds[1] })).status).toBe(200);
  expect(record).toEqual({
    coverPresetId: coverIds[1],
    coverMode: "PRESET",
    coverKey: ownKey,
  });
  expect((await select({ useCover: true })).status).toBe(200);
  expect(record).toEqual({
    coverPresetId: coverIds[1],
    coverMode: "CUSTOM",
    coverKey: ownKey,
  });
  expect(mocks.updateMany).toHaveBeenCalledWith({
    where: { id: "current-user", coverKey: { not: null } },
    data: { coverMode: "CUSTOM" },
  });
});

it("rejects reactivation when the uploaded cover was explicitly removed", async () => {
  record.coverMode = "PRESET";
  record.coverKey = null;
  expect((await select({ useCover: true })).status).toBe(409);
  expect(record.coverMode).toBe("PRESET");
  expect(mocks.update).not.toHaveBeenCalled();
});
