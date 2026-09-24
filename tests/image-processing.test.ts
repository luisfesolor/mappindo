import { afterEach, expect, it, vi } from "vitest";
import {
  cropRectangle,
  prepareImage,
  MAX_SOURCE_IMAGE_BYTES,
  sourceImageTypes,
} from "@/lib/image-processing";
import { MAX_UPLOAD_BYTES } from "@/modules/storage/validation";
afterEach(() => vi.unstubAllGlobals());
it.each([
  [4000, 3000, 1],
  [900, 1600, 3],
  [4096, 2000, 1.92],
])("keeps cropped pixels inside %s x %s at ratio %s", (w, h, ratio) => {
  for (const zoom of [1, 2, 3])
    for (const x of [0, 0.5, 1]) {
      const r = cropRectangle(w, h, ratio, { zoom, x, y: 1 });
      expect(r.x).toBeGreaterThanOrEqual(0);
      expect(r.y).toBeGreaterThanOrEqual(0);
      expect(r.x + r.width).toBeLessThanOrEqual(w);
      expect(r.y + r.height).toBeLessThanOrEqual(h);
      expect(r.width / r.height).toBeCloseTo(ratio);
    }
});
it("rejects invalid dimensions and clamps positioning", () => {
  expect(() => cropRectangle(0, 1, 1, { zoom: 1, x: 0, y: 0 })).toThrow();
  expect(cropRectangle(100, 100, 1, { zoom: 0, x: -1, y: 4 })).toEqual({
    x: 0,
    y: 0,
    width: 100,
    height: 100,
  });
  expect(MAX_SOURCE_IMAGE_BYTES).toBe(8 * 1024 * 1024);
  expect(MAX_UPLOAD_BYTES).toBe(4 * 1024 * 1024);
  expect(sourceImageTypes).toContain("image/heic");
  expect(sourceImageTypes).toContain("image/heif");
});
function canvas(blobs: (Blob | null)[]) {
  const toBlob = vi.fn<(cb: BlobCallback, mime: string, quality: number) => void>(
    (cb) => cb(blobs.shift() ?? null),
  );
  const node = {
    width: 0,
    height: 0,
    getContext: () => ({ drawImage: vi.fn(), fillRect: vi.fn() }),
    toBlob,
  };
  vi.stubGlobal("document", { createElement: () => node });
  return node;
}
it("retries compression until WebP fits backend limit", async () => {
  const node = canvas([
    new Blob([new Uint8Array(MAX_UPLOAD_BYTES + 1)], { type: "image/webp" }),
    new Blob(["pixels"], { type: "image/webp" }),
  ]);
  const file = await prepareImage(
    { naturalWidth: 4000, naturalHeight: 3000 } as HTMLImageElement,
    1,
    { zoom: 1, x: 0.5, y: 0.5 },
    800,
  );
  expect(file.type).toBe("image/webp");
  expect(file.size).toBeLessThanOrEqual(MAX_UPLOAD_BYTES);
  expect(node.width).toBe(800);
  expect(node.height).toBe(800);
  expect(node.toBlob).toHaveBeenCalledTimes(2);
});
it.each([1, 3, 1.92])(
  "accepts real PNG fallback for crop ratio %s without disguising it as WebP",
  async (ratio) => {
    const bytes = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
    canvas([new Blob([bytes], { type: "image/png" })]);
    const file = await prepareImage(
      { naturalWidth: 900, naturalHeight: 600 } as HTMLImageElement,
      ratio,
      { zoom: 1, x: 0.5, y: 0.5 },
      800,
    );
    expect(file.name).toBe("imagen.png");
    expect(file.type).toBe("image/png");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
  },
);
it("uses JPEG when WebP returns null or an oversized lossless fallback", async () => {
  for (const fallback of [
    null,
    new Blob([new Uint8Array(MAX_UPLOAD_BYTES + 1)], { type: "image/png" }),
  ]) {
    const bytes = new Uint8Array([255, 216, 255, 224]);
    const node = canvas([fallback, new Blob([bytes], { type: "image/jpeg" })]);
    const file = await prepareImage(
      { naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement,
      1,
      { zoom: 1, x: 0, y: 0 },
      800,
    );
    expect(node.toBlob.mock.calls[1][1]).toBe("image/jpeg");
    expect(file.name).toBe("imagen.jpg");
    expect(file.type).toBe("image/jpeg");
    expect(new Uint8Array(await file.arrayBuffer())).toEqual(bytes);
  }
});
it("reports encoding failure without producing an upload or requiring another browser", async () => {
  canvas([null, null, null]);
  await expect(
    prepareImage(
      { naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement,
      1,
      { zoom: 1, x: 0, y: 0 },
      800,
    ),
  ).rejects.toThrow("No pudimos preparar");
});
it("never relaxes the upload limit even when no encoder fits", async () => {
  canvas(
    Array.from(
      { length: 9 },
      () =>
        new Blob([new Uint8Array(MAX_UPLOAD_BYTES + 1)], { type: "image/png" }),
    ),
  );
  await expect(
    prepareImage(
      { naturalWidth: 100, naturalHeight: 100 } as HTMLImageElement,
      1,
      { zoom: 1, x: 0, y: 0 },
      800,
    ),
  ).rejects.toThrow("supera 4 MB");
});
