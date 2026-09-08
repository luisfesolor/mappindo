import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { userPhoto } from "@/modules/tours/presentation";
it("keeps the selected preset when custom photo is inactive or removed", () => {
  const user = {
    avatarPresetId: "avatar_07",
    avatarMode: "CUSTOM",
    photoKey: null,
    image: "https://example.test/my-photo.webp",
  };
  expect(userPhoto(user)).toBe(user.image);
  expect(userPhoto({ ...user, avatarMode: "PRESET" })).toContain(
    "avatar_07_camera_young_man.png",
  );
  expect(userPhoto({ ...user, image: null })).toContain(
    "avatar_07_camera_young_man.png",
  );
});
