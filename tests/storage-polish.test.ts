import { describe, it, expect } from "vitest";
import sharp from "sharp";
import { uploadInput, MAX_UPLOAD_BYTES } from "@/modules/storage/validation";
import { normalizeUpload } from "@/modules/storage/normalize";
import { passwordConfirmation } from "@/modules/auth/registration";
import { providerInput } from "@/modules/providers/schema";
const photo = {
  kind: "AVATAR",
  name: "foto.png",
  mimeType: "image/png",
  sizeBytes: 120,
  description: "Mi foto",
};
describe("upload validation", () => {
  it("rejects oversize, mismatched extensions, document-as-avatar and unknown fields", () => {
    for (const change of [
      { sizeBytes: MAX_UPLOAD_BYTES + 1 },
      { name: "foto.exe" },
      { mimeType: "application/pdf", name: "foto.pdf" },
      { ownerId: "someone-else" },
      { name: "../foto.png" },
    ])
      expect(uploadInput.safeParse({ ...photo, ...change }).success).toBe(
        false,
      );
  });
  it("allows a private PDF with a document description", () =>
    expect(
      uploadInput.safeParse({
        ...photo,
        kind: "IDENTITY",
        mimeType: "application/pdf",
        name: "documento.pdf",
      }).success,
    ).toBe(true));
  it.each(["IDENTITY", "PROFESSIONAL"])("accepts CC for %s but rejects shorter document descriptions", (kind) => {
    const document = { ...photo, kind, mimeType: "application/pdf", name: "documento.pdf" };
    expect(uploadInput.parse({ ...document, description: " CC " }).description).toBe("CC");
    for (const description of ["", " ", "C"])
      expect(uploadInput.safeParse({ ...document, description }).success).toBe(false);
    expect(uploadInput.safeParse({ ...photo, description: "CC" }).success).toBe(false);
  });
  it("decodes and converts actual image bytes and rejects a spoofed MIME", async () => {
    const raw = await sharp({
      create: { width: 10, height: 10, channels: 3, background: "#007c79" },
    })
      .png()
      .toBuffer();
    const result = await normalizeUpload(raw, "image/png");
    expect((await sharp(result.body).metadata()).format).toBe("webp");
    await expect(normalizeUpload(raw, "image/jpeg")).rejects.toThrow();
  });
  it("rejects executable content and invalid PDF bodies", async () => {
    await expect(
      normalizeUpload(Buffer.from("<script>alert(1)</script>"), "image/png"),
    ).rejects.toThrow();
    await expect(
      normalizeUpload(
        Buffer.from("%PDF-not-a-complete-file"),
        "application/pdf",
      ),
    ).rejects.toThrow();
  });
});
describe("registration and optional profile", () => {
  it("requires matching passwords on the backend without relaxing length limits", () => {
    const password = "a-valid-long-password";
    expect(
      passwordConfirmation.safeParse({ password, confirmPassword: password })
        .success,
    ).toBe(true);
    for (const value of [
      { password, confirmPassword: "different-password" },
      { password },
      { password: "short", confirmPassword: "short" },
    ])
      expect(passwordConfirmation.safeParse(value).success).toBe(false);
  });
  it("accepts an empty biography and rejects manual photo URLs", () => {
    const profile = {
      displayName: "Laura",
      city: "Bogotá",
      type: "LOCAL_HOST",
      languages: ["es"],
      bio: "",
    };
    expect(providerInput.safeParse(profile).success).toBe(true);
    expect(
      providerInput.safeParse({
        ...profile,
        photoUrl: "https://example.com/a.png",
      }).success,
    ).toBe(false);
  });
});
