import { describe, it, expect } from "vitest";
import { photoUrlInput } from "@/modules/storage/photo-url";
import { providerInput } from "@/modules/providers/schema";
describe("public profile boundaries", () => {
  it.each([
    "http://example.com/photo.jpg",
    "javascript:alert(1)",
    "https://user:password@example.com/a",
    "data:image/png;base64,a",
  ])("rejects unsafe photo URL %s", (url) =>
    expect(photoUrlInput.safeParse(url).success).toBe(false),
  );
  it("accepts an HTTPS photo and an explicit missing-photo fallback", () => {
    expect(photoUrlInput.parse("https://example.com/photo.webp")).toBe(
      "https://example.com/photo.webp",
    );
    expect(photoUrlInput.parse(undefined)).toBe("");
  });
  it("does not let profile input grant roles or verification", () => {
    const profile = {
      type: "LOCAL_HOST",
      displayName: "Anfitrión local",
      city: "Bogotá",
      bio: "Comparto las historias del barrio y de sus vecinos en recorridos por mi ciudad.",
      languages: ["es"],
    };
    expect(providerInput.safeParse(profile).success).toBe(true);
    expect(providerInput.safeParse({ ...profile, role: "ADMIN" }).success).toBe(
      false,
    );
    expect(
      providerInput.safeParse({ ...profile, verificationStatus: "APPROVED" })
        .success,
    ).toBe(false);
  });
});
