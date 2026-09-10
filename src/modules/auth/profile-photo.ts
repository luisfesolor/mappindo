export function hasUploadedProfilePhoto(user: { photoKey: string | null; avatarMode: string }) {
  return user.avatarMode === "CUSTOM" && Boolean(user.photoKey);
}
