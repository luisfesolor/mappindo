export const avatarFiles = {
  avatar_01: "avatar_01_bearded_traveler.png",
  avatar_02: "avatar_02_bucket_hat_woman.png",
  avatar_03: "avatar_03_cap_sunglasses_man.png",
  avatar_04: "avatar_04_bun_sunscreen_woman.png",
  avatar_05: "avatar_05_glasses_hiker_man.png",
  avatar_06: "avatar_06_scarf_woman.png",
  avatar_07: "avatar_07_camera_young_man.png",
  avatar_08: "avatar_08_headscarf_sunglasses_woman.png",
  avatar_09: "avatar_09_blonde_outdoor_woman.png",
  avatar_10: "avatar_10_red_beanie_camper.png",
} as const;
export type AvatarId = keyof typeof avatarFiles;
export const avatarIds = Object.keys(avatarFiles) as AvatarId[];
export function presetAvatar(id: string) {
  return `/avatars/${avatarFiles[id as AvatarId] ?? avatarFiles.avatar_01}`;
}
export const avatarSelect = {
  coverPresetId: true,
  coverMode: true,
  coverKey: true,
  avatarPresetId: true,
  avatarMode: true,
  photoKey: true,
  image: true,
} as const;

export const avatarNames: Record<AvatarId, string> = {
  avatar_01: "Mochilero",
  avatar_02: "Exploradora urbana",
  avatar_03: "Caminante",
  avatar_04: "Viajera solar",
  avatar_05: "Senderista",
  avatar_06: "Nómada",
  avatar_07: "Fotógrafo viajero",
  avatar_08: "Aventurera",
  avatar_09: "Exploradora de montaña",
  avatar_10: "Campista",
};
