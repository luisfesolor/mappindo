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
  nightlife: "Cerveza y noche",
  nature: "Naturaleza",
  art: "Arte y creatividad",
  coffee: "Café",
};
