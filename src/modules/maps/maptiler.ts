import "server-only";
import { z } from "zod";
import { DomainError } from "@/lib/errors";
import { cityContext, type CityContext } from "./city-context";
import { type MapPlace, hasLocation } from "./types";
const searchInput = z.object({
  query: z.string().trim().min(3).max(120),
  city: z.string().trim().min(2).max(100),
});
export function validateSearch(input: { query: string; city: string }) {
  const parsed = searchInput.safeParse(input);
  if (!parsed.success)
    throw new DomainError(
      "Consulta inválida: escribe entre 3 y 120 caracteres.",
    );
  const context = cityContext(parsed.data.city);
  if (!context)
    throw new DomainError(
      "Ciudad no soportada. Puedes ubicar el punto directamente en el mapa.",
    );
  return { query: parsed.data.query, context };
}
const feature = z.object({
  id: z.union([z.string(), z.number()]).optional(),
  text: z.string().optional(),
  text_es: z.string().optional(),
  place_name: z.string().optional(),
  center: z.tuple([z.number(), z.number()]).optional(),
  geometry: z
    .object({
      type: z.literal("Point"),
      coordinates: z.tuple([z.number(), z.number()]),
    })
    .optional(),
});
const normalize = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
export function normalizePlaces(
  payload: unknown,
  city: CityContext,
): MapPlace[] {
  const collection = z
    .object({ features: z.array(z.unknown()) })
    .safeParse(payload);
  if (!collection.success) return [];
  const places: MapPlace[] = [];
  for (const raw of collection.data.features) {
    const parsed = feature.safeParse(raw);
    if (!parsed.success) continue;
    const f = parsed.data;
    const coordinates = f.center ?? f.geometry?.coordinates;
    const name = (
      f.text_es ||
      f.text ||
      f.place_name?.split(",")[0] ||
      ""
    ).trim();
    if (!coordinates || !name) continue;
    const [longitude, latitude] = coordinates;
    const [west, south, east, north] = city.bbox;
    if (
      !hasLocation({ latitude, longitude }) ||
      longitude < west ||
      longitude > east ||
      latitude < south ||
      latitude > north
    )
      continue;
    if (
      places.some(
        (p) =>
          normalize(p.name) === normalize(name) &&
          // Nearby entries for the same POI can mark different entrances.
          Math.hypot(
            p.latitude - latitude,
            (p.longitude - longitude) * Math.cos((latitude * Math.PI) / 180),
          ) *
            111320 <
            150,
      )
    )
      continue;
    places.push({
      id: String(f.id ?? `${longitude}:${latitude}:${normalize(name)}`),
      name: name.slice(0, 100),
      address: (f.place_name || "").trim().slice(0, 500),
      latitude,
      longitude,
    });
    if (places.length === 5) break;
  }
  return places;
}
export async function searchPlaces(input: {
  query: string;
  city: string;
}): Promise<MapPlace[]> {
  const { query, context } = validateSearch(input);
  const key = process.env.MAPTILER_GEOCODING_KEY;
  if (!key)
    throw new DomainError(
      "Servicio temporalmente no disponible. Puedes ubicar el punto en el mapa.",
      503,
    );
  try {
    const url = new URL(
      `https://api.maptiler.com/geocoding/${encodeURIComponent(query)}.json`,
    );
    url.search = new URLSearchParams({
      key,
      country: "co",
      language: "es",
      proximity: context.center.join(","),
      bbox: context.bbox.join(","),
      autocomplete: "true",
      limit: "5",
      types: "poi,address",
    }).toString();
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("geocoding-unavailable");
    return normalizePlaces(await response.json(), context);
  } catch {
    // Never propagate the authenticated URL, provider payload or fetch error.
    throw new DomainError(
      "Servicio temporalmente no disponible. Puedes ubicar el punto en el mapa.",
      503,
    );
  }
}
