export const categoryIds = [
  "culture",
  "food",
  "nightlife",
  "nature",
  "art",
  "coffee",
] as const;
export const categoryLabels: Record<(typeof categoryIds)[number], string> = {
  culture: "Cultura e historia",
  food: "Gastronomía",
  nightlife: "Vida nocturna",
  nature: "Naturaleza y aire libre",
  art: "Arte y creatividad",
  coffee: "Café",
};
export function categoryLabel(id: string, fallback?: string) {
  return id in categoryLabels ? categoryLabels[id as keyof typeof categoryLabels] : (fallback ?? id);
}
