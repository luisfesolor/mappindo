import { normalizeSearch } from "./search";
export const cityOptions = [
  "Bogotá",
  "Medellín",
  "Cartagena",
  "Cali",
  "Santa Marta",
] as const;
export function suggestCities(cities: readonly string[], value: string) {
  const q = normalizeSearch(value);
  if (q.length < 2) return [];
  return [
    ...new Map(cities.map((city) => [normalizeSearch(city), city])).values(),
  ]
    .map((city) => {
      const n = normalizeSearch(city);
      return {
        city,
        rank: n === q ? 0 : n.startsWith(q) ? 1 : n.includes(q) ? 2 : 3,
      };
    })
    .filter((x) => x.rank < 3)
    .sort((a, b) => a.rank - b.rank || a.city.localeCompare(b.city, "es"))
    .slice(0, 6)
    .map((x) => x.city);
}

export function cityDisplayName(cities: readonly string[], value: string) {
  const canonical = cities.find(
    (city) => normalizeSearch(city) === normalizeSearch(value),
  );
  return canonical ?? value.charAt(0).toLocaleUpperCase("es") + value.slice(1);
}
