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
  address: z.string().optional(),
  place_type: z.array(z.string()).optional(),
  relevance: z.number().finite().optional(),
  matching_text: z.string().optional(),
  matching_place_name: z.string().optional(),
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

// Normalize separators only. Never infer a street or door number.
export function normalizeAddressQuery(value: string) {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .replace(/\s*[-–—]\s*/g, "-")
    .replace(/\s*#\s*/g, " # ")
    .replace(
      /^((?:calle|carrera|avenida|av|cra|kr|cl|diagonal|transversal)\.?\s+\d+[a-z]?(?:\s+(?:bis|sur|norte|este|oeste))*)\s+(\d+[a-z]?-\d+[a-z]?)/i,
      "$1 # $2",
    );
}
const streetPattern =
  /^(?:calle|carrera|avenida|av|cra|kr|cl|diagonal|transversal)\b/i;
const firstPart = (value: string) => normalizeAddressQuery(value.split(",")[0]);
const numbered = (value: string) =>
  streetPattern.test(value) && /\d+[a-z]?\s*-\s*\d+[a-z]?/i.test(value);

export function normalizePlaces(
  payload: unknown,
  city: CityContext,
  query = "",
): MapPlace[] {
  const collection = z
    .object({ features: z.array(z.unknown()) })
    .safeParse(payload);
  if (!collection.success) return [];
  const candidates: { place: MapPlace; score: number; relevance: number }[] =
    [];
  const wanted = firstPart(query);
  const specific = numbered(wanted);
  const wantedStreet = normalize(wanted.split("#")[0]);
  for (const raw of collection.data.features) {
    const parsed = feature.safeParse(raw);
    if (!parsed.success) continue;
    const f = parsed.data;
    const coordinates = f.center ?? f.geometry?.coordinates;
    const street = (
      f.text_es ||
      f.text ||
      f.place_name?.split(",")[0] ||
      ""
    ).trim();
    if (!coordinates || !street) continue;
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
    const fullLabel = firstPart(f.place_name || "");
    const house = f.address?.trim();
    // MapTiler also labels street centroids as address, without a house number.
    const kind: MapPlace["kind"] = f.place_type?.includes("address")
      ? house || numbered(fullLabel)
        ? "address"
        : "road"
      : f.place_type?.includes("road")
        ? "road"
        : f.place_type?.includes("poi")
          ? "poi"
          : undefined;
    const name =
      kind === "address"
        ? numbered(fullLabel)
          ? fullLabel
          : house && !normalize(street).endsWith(normalize(house))
            ? street + " # " + normalizeAddressQuery(house)
            : street
        : street;
    const address = f.place_name?.trim() || (house ? name : "");
    const place: MapPlace = {
      id: String(f.id ?? longitude + ":" + latitude + ":" + normalize(name)),
      name: name.slice(0, 100),
      address: address.slice(0, 500),
      latitude,
      longitude,
      ...(kind ? { kind } : {}),
    };
    const aliases = [
      name,
      fullLabel,
      f.matching_text || "",
      f.matching_place_name || "",
    ].map((v) => normalize(firstPart(v)));
    const exact = normalize(firstPart(name)) === normalize(wanted);
    const sameStreet = normalize(street) === wantedStreet;
    const score = specific
      ? kind === "address" && exact
        ? 50
        : kind === "address" && sameStreet
          ? 40
          : kind === "road" && sameStreet
            ? 30
            : kind === "poi" &&
                aliases.some(
                  (v) => v === wantedStreet || v.startsWith(wantedStreet + " "),
                )
              ? 20
              : 0
      : aliases.some((v) => v === normalize(wanted))
        ? 20
        : 10;
    // A numbered address must not be padded with unrelated provider fallbacks.
    if (specific && score === 0) continue;
    candidates.push({ place, score, relevance: f.relevance ?? 0 });
  }
  candidates.sort((a, b) => b.score - a.score || b.relevance - a.relevance);
  const places: MapPlace[] = [];
  for (const { place } of candidates) {
    if (
      places.some(
        (p) =>
          normalize(p.name) === normalize(place.name) &&
          (place.kind !== "address" ||
            normalize(p.address) === normalize(place.address)) &&
          Math.hypot(
            p.latitude - place.latitude,
            (p.longitude - place.longitude) *
              Math.cos((place.latitude * Math.PI) / 180),
          ) *
            111320 <
            150,
      )
    )
      continue;
    places.push(place);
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
  const unavailable = () =>
    new DomainError(
      "Servicio temporalmente no disponible. Puedes ubicar el punto en el mapa.",
      503,
    );
  if (!key) throw unavailable();
  let origin: string;
  try {
    const appUrl = new URL(process.env.APP_ORIGIN ?? "");
    if (appUrl.protocol !== "http:" && appUrl.protocol !== "https:")
      throw unavailable();
    origin = appUrl.origin;
  } catch {
    throw unavailable();
  }
  const normalized = normalizeAddressQuery(query);
  const specific = numbered(firstPart(normalized));
  const scoped = specific
    ? firstPart(normalized) + ", " + context.name + ", Colombia"
    : normalized;
  const request = async (exact: boolean): Promise<unknown[]> => {
    const url = new URL(
      "https://api.maptiler.com/geocoding/" +
        encodeURIComponent(scoped) +
        ".json",
    );
    url.search = new URLSearchParams({
      key,
      country: "co",
      language: "es",
      proximity: context.center.join(","),
      bbox: context.bbox.join(","),
      autocomplete: String(!exact),
      limit: "10",
      types: exact ? "address" : "address,road,poi",
    }).toString();
    const response = await fetch(url, {
      cache: "no-store",
      headers: { Origin: origin },
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error("geocoding-unavailable");
    const payload = z
      .object({ features: z.array(z.unknown()) })
      .safeParse(await response.json());
    return payload.success ? payload.data.features : [];
  };
  try {
    const features = await request(specific);
    const initial = normalizePlaces({ features }, context, normalized);
    if (
      !specific ||
      initial.some(
        (p) =>
          p.kind === "address" &&
          normalize(firstPart(p.name)) === normalize(firstPart(normalized)),
      )
    )
      return initial;
    return normalizePlaces(
      { features: [...features, ...(await request(false))] },
      context,
      normalized,
    );
  } catch {
    // Never propagate the authenticated URL, provider payload or fetch error.
    throw unavailable();
  }
}
