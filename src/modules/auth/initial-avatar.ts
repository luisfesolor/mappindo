import { avatarIds, type AvatarId } from "./avatars";

// A deliberately small, reviewable list of common first names. Ambiguous names
// stay in the database's existing general random pool.
const masculineNames = new Set([
  "alejandro", "andres", "antonio", "camilo", "carlos", "daniel",
  "david", "diego", "felipe", "fernando", "francisco", "javier",
  "jorge", "jose", "juan", "luis", "manuel", "mateo", "miguel",
  "nicolas", "pablo", "pedro", "ricardo", "santiago", "sebastian",
]);
const feminineNames = new Set([
  "alejandra", "ana", "camila", "carolina", "catalina", "claudia",
  "daniela", "diana", "elena", "fernanda", "gabriela", "isabella",
  "juliana", "laura", "lucia", "maria", "mariana", "natalia",
  "patricia", "paula", "sara", "sofia", "valentina", "victoria",
]);
const masculineAvatars = ["avatar_01", "avatar_03", "avatar_05", "avatar_07", "avatar_10"] as const satisfies readonly AvatarId[];
const feminineAvatars = ["avatar_02", "avatar_04", "avatar_06", "avatar_08", "avatar_09"] as const satisfies readonly AvatarId[];

function firstName(name: string | null | undefined) {
  const first = name?.trim().match(/^([\p{L}]+)(?:[\s-]|$)/u)?.[1];
  return first?.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("es") ?? "";
}

function stableHash(value: string) {
  let hash = 2166136261;
  for (let i = 0; i < value.length; i += 1) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

export function initialAvatarPreset(name: string | null | undefined, userId: string): AvatarId | null {
  const first = firstName(name);
  const pool = masculineNames.has(first)
    ? masculineAvatars
    : feminineNames.has(first)
      ? feminineAvatars
      : null;
  if (!pool || !userId || !avatarIds.length) return null;
  return pool[stableHash(userId) % pool.length];
}
