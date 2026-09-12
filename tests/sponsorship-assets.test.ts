import { beforeEach, afterEach, expect, it, vi } from "vitest";
import sharp from "sharp";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  transaction: vi.fn(),
  create: vi.fn(),
  audit: vi.fn(),
  put: vi.fn(),
  remove: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ admin: m.admin }));
vi.mock("@/modules/storage/s3", () => ({
  publicImage: (key: string) => `https://assets.test/${key}`,
  put: m.put,
  remove: m.remove,
}));
vi.mock("@/lib/db", () => ({ db: () => ({ $transaction: m.transaction }) }));
import { DomainError } from "@/lib/errors";
import { POST } from "@/app/api/admin/sponsorships/assets/route";
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.admin.mockResolvedValue({ id: "admin" });
  m.create.mockResolvedValue({ id: "asset" });
  m.remove.mockResolvedValue(undefined);
  m.transaction.mockImplementation(async (fn) =>
    fn({
      sponsorshipAsset: { create: m.create },
      adminAction: { create: m.audit },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
async function request(
  bytes: Uint8Array,
  purpose = "LOGO",
  altText = "Logo de prueba",
  type = "image/png",
) {
  const body = new FormData();
  body.set("purpose", purpose);
  body.set("altText", altText);
  body.set("file", new File([new Uint8Array(bytes)], "test.png", { type }));
  const encoded = new Response(body);
  return new Request("http://localhost:3000/api/admin/sponsorships/assets", {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "Content-Type": encoded.headers.get("content-type")!,
    },
    body: await encoded.arrayBuffer(),
  });
}
const png = (width = 100, height = 100) =>
  sharp({ create: { width, height, channels: 3, background: "#008080" } })
    .png()
    .toBuffer();
it.each([401, 403])(
  "requires ADMIN before reading upload (%s)",
  async (status) => {
    m.admin.mockRejectedValue(new DomainError("No autorizado", status));
    expect((await POST(await request(new Uint8Array()))).status).toBe(status);
    expect(m.put).not.toHaveBeenCalled();
  },
);
it("normalizes real PNG bytes to controlled public WebP and audits", async () => {
  const r = await POST(await request(await png()));
  expect(r.status).toBe(200);
  expect(await r.json()).toMatchObject({ id: "asset" });
  expect(m.put).toHaveBeenCalledWith(
    expect.stringMatching(/^sponsorships\/.*\.webp$/),
    expect.any(Buffer),
    "image/webp",
    false,
  );
  expect(m.create).toHaveBeenCalledWith({
    data: expect.objectContaining({
      purpose: "LOGO",
      width: 100,
      height: 100,
      createdById: "admin",
    }),
  });
  expect(m.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({
      action: "SPONSORSHIP_ASSET_UPLOADED",
      actorId: "admin",
    }),
  });
});
it("rejects forged formats, missing alt and wrong placement ratios", async () => {
  expect((await POST(await request(Buffer.from("not a PNG")))).status).toBe(
    400,
  );
  expect((await POST(await request(await png(), "LOGO", ""))).status).toBe(422);
  expect(
    (await POST(await request(await png(), "HOME_RAIL_LEFT"))).status,
  ).toBe(400);
  expect(m.put).not.toHaveBeenCalled();
});
it("rejects oversized uploads without storage writes", async () => {
  expect(
    (await POST(await request(new Uint8Array(4 * 1024 * 1024 + 70000)))).status,
  ).toBe(413);
  expect(m.put).not.toHaveBeenCalled();
});
it("removes its own object if database registration fails", async () => {
  m.transaction.mockRejectedValue(new DomainError("No se pudo registrar", 503));
  expect((await POST(await request(await png()))).status).toBe(503);
  expect(m.remove).toHaveBeenCalledWith(m.put.mock.calls[0][0], false);
});
