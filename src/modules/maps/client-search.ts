import { hasLocation, type MapPlace } from "./types";

// The internal API returns the array itself, never { results } or { places }.
export function parsePlaces(payload: unknown): MapPlace[] {
  if (
    !Array.isArray(payload) ||
    !payload.every(
      (p) =>
        p &&
        typeof p.id === "string" &&
        typeof p.name === "string" &&
        typeof p.address === "string" &&
        (p.kind === undefined || ["address", "road", "poi"].includes(p.kind)) &&
        (p.match === undefined || p.match === "approximate") &&
        hasLocation(p),
    )
  ) {
    throw new Error("Respuesta de búsqueda inválida.");
  }
  return payload.slice(0, 5);
}
export async function fetchPlaces(
  query: string,
  city: string,
  signal: AbortSignal,
) {
  const response = await fetch(
    `/api/maps/search?${new URLSearchParams({ q: query.trim(), city })}`,
    { signal, cache: "no-store" },
  );
  if (!response.ok) throw new Error("La búsqueda no está disponible.");
  const payload = await response.json();
  // Covers adapters that finish parsing after cancellation or ignore fetch's signal.
  signal.throwIfAborted();
  return parsePlaces(payload);
}
