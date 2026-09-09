import "server-only";
import { presetAvatar } from "@/modules/auth/avatars";
export type AvatarUser = {
  avatarPresetId: string;
  avatarMode: string;
  photoKey: string | null;
  image: string | null;
};
export function userPhoto(user: AvatarUser) {
  return (
    (user.avatarMode === "CUSTOM"
      ? (user.photoKey ? publicImage(user.photoKey) : "") || user.image
      : "") || presetAvatar(user.avatarPresetId)
  );
}
import { publicImage } from "@/modules/storage/s3";
export function tourPhoto(tour: {
  coverPhotoUrl: string;
  images: { objectKey: string; alt: string }[];
}) {
  return (
    tour.coverPhotoUrl ||
    (tour.images[0] ? publicImage(tour.images[0].objectKey) : "")
  );
}
export function providerPhoto(provider: {
  user?: AvatarUser;
  photoUrl: string;
  photoKey: string | null;
}) {
  if (provider.user) return userPhoto(provider.user);
  return (
    provider.photoUrl ||
    (provider.photoKey ? publicImage(provider.photoKey) : "")
  );
}

import { selectProfileCover } from "@/modules/auth/covers";
export function profileCover(user: {
  coverPresetId: string;
  coverMode: string;
  coverKey: string | null;
}) {
  return selectProfileCover(
    user,
    user.coverKey ? publicImage(user.coverKey) : "",
  );
}
