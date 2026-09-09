import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { avatarIds, avatarFiles, presetAvatar } from "@/modules/auth/avatars";
import { passwordConfirmation } from "@/modules/auth/registration";
describe("official avatars and passwords", () => {
  it("maps ten stable IDs to the supplied PNG assets", () => {
    expect(avatarIds).toHaveLength(10);
    for (const id of avatarIds) {
      expect(presetAvatar(id)).toBe("/avatars/" + avatarFiles[id]);
      expect(
        fs.existsSync(path.join(process.cwd(), "public", presetAvatar(id))),
      ).toBe(true);
    }
  });
  it("requires eight characters for new passwords, not twelve", () => {
    expect(
      passwordConfirmation.safeParse({
        password: "MapTest8",
        confirmPassword: "MapTest8",
      }).success,
    ).toBe(true);
    expect(
      passwordConfirmation.safeParse({
        password: "Test123",
        confirmPassword: "Test123",
      }).success,
    ).toBe(false);
    expect(
      passwordConfirmation.safeParse({
        password: "MapTest8",
        confirmPassword: "MapTest9",
      }).success,
    ).toBe(false);
  });
});
