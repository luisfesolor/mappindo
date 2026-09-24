import { beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({
  actor: vi.fn(),
  findFirst: vi.fn(),
  put: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ actor: mocks.actor }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
vi.mock("@/lib/db", () => ({
  db: () => ({ uploadIntent: { findFirst: mocks.findFirst } }),
}));
vi.mock("@/modules/storage/s3", () => ({ put: mocks.put }));
import { PUT } from "@/app/api/uploads/[id]/transfer/route";

const url = "http://localhost:3000/api/uploads/intent-1/transfer";
const bytes = new Uint8Array([137, 80, 78, 71]);
const intent = {
  id: "intent-1",
  ownerId: "user-1",
  completedAt: null,
  expiresAt: new Date(Date.now() + 60_000),
  mimeType: "image/png",
  sizeBytes: bytes.length,
  temporaryKey: "pending/user-1/intent-1",
};
function request(body: Uint8Array = bytes, mime = "image/png") {
  return new Request(url, {
    method: "PUT",
    headers: { origin: "http://localhost:3000", "content-type": mime },
    body: Buffer.from(body),
  });
}
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  mocks.actor.mockResolvedValue({ id: "user-1" });
  mocks.findFirst.mockResolvedValue(intent);
});

it("accepts a synthetic cropped file through the owned, private pending intent", async () => {
  const response = await PUT(request(), {
    params: Promise.resolve({ id: intent.id }),
  });
  expect(response.status).toBe(200);
  expect(mocks.findFirst).toHaveBeenCalledWith({
    where: { id: intent.id, ownerId: "user-1", completedAt: null },
  });
  expect(mocks.put).toHaveBeenCalledWith(
    intent.temporaryKey,
    Buffer.from(bytes),
    "image/png",
    true,
  );
});

it("does not transfer an intent that is not owned by the actor", async () => {
  mocks.findFirst.mockResolvedValue(null);
  const response = await PUT(request(), {
    params: Promise.resolve({ id: intent.id }),
  });
  expect(response.status).toBe(404);
  expect(mocks.put).not.toHaveBeenCalled();
});

it("rejects a different MIME or byte count before writing to R2", async () => {
  const wrongMime = await PUT(request(bytes, "image/jpeg"), {
    params: Promise.resolve({ id: intent.id }),
  });
  const wrongSize = await PUT(request(new Uint8Array([1, 2, 3])), {
    params: Promise.resolve({ id: intent.id }),
  });
  expect(wrongMime.status).toBe(422);
  expect(wrongSize.status).toBe(422);
  expect(mocks.put).not.toHaveBeenCalled();
});
