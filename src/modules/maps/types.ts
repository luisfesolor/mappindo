export type MapPlace = {
  id: string;
  name: string;
  address: string;
  kind?: "address" | "road" | "poi";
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
export function placePatch(name: string, place: MapPlace) {
  return {
    latitude: place.latitude,
    longitude: place.longitude,
    address: place.address,
    ...(!name.trim() || name.trim() === "Punto de encuentro"
      ? { name: place.name.slice(0, 100) }
      : {}),
  };
}
