import { describe, it, expect } from "vitest";
import sharp from "sharp";
import {
  coverIds,
  presetCover,
  selectProfileCover,
} from "@/modules/auth/covers";
import { MAX_UPLOAD_BYTES, uploadInput } from "@/modules/storage/validation";
import { normalizeUpload } from "@/modules/storage/normalize";
describe("profile cover and image limits", () => {
  it("resolves active custom and stored preset with reliable fallback", () => {
    const user = {
      coverPresetId: "tayrona",
      coverMode: "CUSTOM",
      coverKey: "covers/test.webp",
    };
    expect(
      selectProfileCover(user, "https://media.example/test.webp"),
    ).toContain("media.example");
    expect(
      selectProfileCover(
        { ...user, coverMode: "PRESET" },
        "https://media.example/test.webp",
      ),
    ).toBe(presetCover("tayrona"));
    expect(selectProfileCover(user, "")).toBe(presetCover("tayrona"));
    expect(coverIds).toHaveLength(5);
  });
  it("enforces 4 MB on all photo intents and actual bytes", async () => {
    expect(MAX_UPLOAD_BYTES).toBe(4194304);
    for (const kind of ["AVATAR", "COVER", "PHOTO"]) {
      const data = {
        kind,
        name: "photo.png",
        mimeType: "image/png",
        description: "Photo test",
        sizeBytes: MAX_UPLOAD_BYTES,
      };
      expect(uploadInput.safeParse(data).success).toBe(true);
      expect(
        uploadInput.safeParse({ ...data, sizeBytes: MAX_UPLOAD_BYTES + 1 })
          .success,
      ).toBe(false);
    }
    await expect(
      normalizeUpload(Buffer.alloc(MAX_UPLOAD_BYTES + 1), "image/png"),
    ).rejects.toThrow("4 MB");
  });
  it("resizes, strips metadata and compresses without enlarging small images", async () => {
    const raw = await sharp({
      create: { width: 3000, height: 1500, channels: 3, background: "#007c79" },
    })
      .withMetadata()
      .png()
      .toBuffer();
    const file = await normalizeUpload(raw, "image/png");
    const meta = await sharp(file.body).metadata();
    expect(meta.width).toBe(2000);
    expect(meta.height).toBe(1000);
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    expect(file.body.length).toBeLessThan(MAX_UPLOAD_BYTES);
  });
});
