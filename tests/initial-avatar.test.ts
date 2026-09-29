import { describe, expect, it } from "vitest";
import { avatarIds } from "@/modules/auth/avatars";
import { initialAvatarPreset } from "@/modules/auth/initial-avatar";

const masculine = new Set(["avatar_01", "avatar_03", "avatar_05", "avatar_07", "avatar_10"]);
const feminine = new Set(["avatar_02", "avatar_04", "avatar_06", "avatar_08", "avatar_09"]);

describe("initial avatar selection", () => {
  it.each(["Juan Pérez", "José María", "  ANDRÉS  Rojas", "Sebastián"])(
    "uses the masculine preset pool for %s",
    (name) => expect(masculine.has(initialAvatarPreset(name, "user-123")!)).toBe(true),
  );
  it.each(["Ana María", "Sofía", "  MARÍA José  ", "Lucía-Fernanda"])(
    "uses the feminine preset pool for %s",
    (name) => expect(feminine.has(initialAvatarPreset(name, "user-123")!)).toBe(true),
  );
  it.each(["Alex", "Andrea", "Sam", "Noa", "Avery", "Ximara", "", "  ", "123 Ana", "Dr. Ana"])(
    "keeps the general database default for %s",
    (name) => expect(initialAvatarPreset(name, "user-123")).toBeNull(),
  );
  it("is stable for a user and distributes different users within an allowed pool", () => {
    const samples = Array.from({ length: 40 }, (_, index) =>
      initialAvatarPreset("Ana", `user-${index}`),
    );
    expect(new Set(samples).size).toBeGreaterThan(1);
    expect(initialAvatarPreset("Ana", "user-8")).toBe(initialAvatarPreset("Ana", "user-8"));
    expect(samples.every((id) => id && avatarIds.includes(id))).toBe(true);
  });
});
