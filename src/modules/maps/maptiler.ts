import "server-only";
import { z } from "zod";
import { DomainError } from "@/lib/errors";
import { cityContext, type CityContext } from "./city-context";
import { type MapPlace, hasLocation } from "./types";
import {
  addressKey as normalize,
  firstAddressPart as firstPart,
  isNumberedAddress as numbered,
  normalizeAddressQuery,
} from "./address";
export { normalizeAddressQuery } from "./address";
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
function localQuery(query: string, city: CityContext) {
  // A typed city/country suffix scopes the query; it is not part of a business name.
  const parts = query
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  while (
    parts.length > 1 &&
    [normalize(city.name), "colombia"].includes(normalize(parts.at(-1)!))
  )
    parts.pop();
  const text = parts.join(", ");
  const suffix = new RegExp(
    `\\s+${normalize(city.name).replace(/ /g, "\\s+")}$`,
    "i",
  );
  const folded = text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const match = suffix.exec(folded);
  if (match) return text.slice(0, match.index).trim();
  return text;
}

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
  const wanted = firstPart(localQuery(query, city));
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
    // Administrative centroids are never a street address or a found business.
    if (f.place_type?.length && !kind) continue;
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
    const wantedKey = normalize(wanted);
    const matchingName = aliases.some(
      (alias) =>
        ` ${alias} `.includes(` ${wantedKey} `) ||
        (wantedKey.length >= 3 && alias.startsWith(wantedKey)),
    );
    const score = specific
      ? kind === "address" && exact
        ? 50
        : kind === "address" && sameStreet
          ? 40
          : kind === "road" && sameStreet
            ? 30
            : 0
      : aliases.some((v) => v === wantedKey)
        ? 20
        : matchingName || !wantedKey
          ? 10
          : 0;
    // A numbered address must not be padded with unrelated provider fallbacks.
    if (score === 0) continue;
    if (
      query &&
      (kind === "road" || (kind === "address" && specific && !exact))
    )
      place.match = "approximate";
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
  const local = localQuery(normalized, context);
  const specific = numbered(firstPart(local));
  const scoped = local + ", " + context.name + ", Colombia";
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
          normalize(firstPart(p.name)) === normalize(firstPart(local)),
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
