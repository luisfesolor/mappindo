export const coverIds = [
  "cartagena",
  "cocora",
  "guatape",
  "tayrona",
  "tatacoa",
] as const;
export type CoverId = (typeof coverIds)[number];
export const coverNames: Record<CoverId, string> = {
  cartagena: "Cartagena",
  cocora: "Valle de Cocora",
  guatape: "Guatapé",
  tayrona: "Tayrona",
  tatacoa: "La Tatacoa",
};
export function presetCover(id: string) {
  return (
    "/profile-covers/mappindo_cover_" +
    (coverIds.includes(id as CoverId) ? id : "cartagena") +
    "-v2.png"
  );
}
export function selectProfileCover(
  user: { coverPresetId: string; coverMode: string; coverKey: string | null },
  customUrl: string,
) {
  return user.coverMode === "CUSTOM" && customUrl
    ? customUrl
    : presetCover(user.coverPresetId);
}
