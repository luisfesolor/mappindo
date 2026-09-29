import { addressKey, firstAddressPart } from "./address";
export type MapPlace = {
  id: string;
  name: string;
  address: string;
  kind?: "address" | "road" | "poi";
  match?: "approximate";
  latitude: number;
  longitude: number;
};
export type Location = { latitude: number | null; longitude: number | null };
export function hasLocation(
  value: Location,
): value is { latitude: number; longitude: number } {
  return (
    typeof value.latitude === "number" &&
    Number.isFinite(value.latitude) &&
    Math.abs(value.latitude) <= 90 &&
    typeof value.longitude === "number" &&
    Number.isFinite(value.longitude) &&
    Math.abs(value.longitude) <= 180
  );
}
function automaticPlaceName(name: string, previousAddress: string) {
  return (
    !name.trim() ||
    name.trim() === "Punto de encuentro" ||
    (!!previousAddress &&
      addressKey(name) === addressKey(firstAddressPart(previousAddress)))
  );
}

export function manualPlacePatch(
  name: string,
  previousAddress: string,
  query: string,
) {
  const address = query.trim().slice(0, 500);
  return {
    latitude: null,
    longitude: null,
    address,
    ...(automaticPlaceName(name, previousAddress)
      ? { name: firstAddressPart(address).slice(0, 100) }
      : {}),
  };
}

export function placePatch(
  name: string,
  place: MapPlace,
  previousAddress = "",
  query = "",
) {
  const approximate = place.match === "approximate" || place.kind === "road";
  if (approximate && query.trim())
    return manualPlacePatch(name, previousAddress, query);
  return {
    latitude: approximate ? null : place.latitude,
    longitude: approximate ? null : place.longitude,
    address: place.address,
    ...(automaticPlaceName(name, previousAddress)
      ? {
          name: place.name.slice(0, 100),
        }
      : {}),
  };
}
