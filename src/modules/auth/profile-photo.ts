export function hasUploadedProfilePhoto(user: { photoKey: string | null }) {
  return Boolean(user.photoKey);
}
