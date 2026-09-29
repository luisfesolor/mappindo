import { expect, it } from "vitest";
import {
  patchStop,
  reorderStops,
  removeStop,
} from "@/modules/maps/stop-editor";
import { manualPlacePatch, placePatch } from "@/modules/maps/types";
import { blankPlan } from "@/modules/tours/wizard";
const keys = ["meeting", "second", "third"];
const stops = keys.map((_, i) => ({
  ...blankPlan.stops[0],
  name: i === 0 ? "Encuentro" : "",
  latitude: i === 0 ? 4.6 : null,
  longitude: i === 0 ? -74 : null,
}));
it.each([1, 2])("search selection on stop %i only updates that stop", (i) => {
  const place = {
    id: "museum",
    name: "Museo del Oro",
    address: "Bogotá",
    latitude: 4.6018,
    longitude: -74.0718,
  };
  const updated = patchStop(
    stops,
    keys,
    keys[i],
    placePatch(stops[i].name, place),
  );
  expect(updated[i]).toMatchObject({
    name: place.name,
    address: place.address,
    latitude: place.latitude,
    longitude: place.longitude,
  });
  stops.forEach((stop, n) => {
    if (n !== i) expect(updated[n]).toBe(stop);
  });
});
it("reordering preserves selected key, names and coordinates", () => {
  const located = patchStop(stops, keys, "third", {
    latitude: 5,
    longitude: -75,
  });
  const result = reorderStops(located, keys, 2, 0);
  expect(result.keys.indexOf("third")).toBe(0);
  expect(result.stops[0]).toBe(located[2]);
  expect(result.stops[2]).toBe(located[0]);
});
it("clearing the active stop keeps the other coordinates", () => {
  const located = patchStop(stops, keys, "second", {
    latitude: 5,
    longitude: -75,
  });
  const cleared = patchStop(located, keys, "second", {
    latitude: null,
    longitude: null,
  });
  expect(cleared[0]).toBe(stops[0]);
  expect(cleared[1]).toMatchObject({ latitude: null, longitude: null });
});
it("deleting the active stop selects a surviving neighbor and rejects stale keys", () => {
  const result = removeStop(stops, keys, "second", "second");
  expect(result.active).toBe("third");
  expect(
    patchStop(result.stops, result.keys, "second", {
      latitude: 0,
      longitude: 0,
    }),
  ).toEqual(result.stops);
  expect(
    removeStop([stops[0]], [keys[0]], keys[0], keys[0]).stops,
  ).toHaveLength(1);
});
it("changes the previous automatic business name together with its address and pin", () => {
  const place = {
    id: "next",
    kind: "poi" as const,
    name: "Café de prueba dos",
    address: "Café de prueba dos, Bogotá, Colombia",
    latitude: 4.7,
    longitude: -74.08,
  };
  expect(
    placePatch(
      "Café de prueba uno",
      place,
      "Café de prueba uno, Bogotá, Colombia",
    ),
  ).toEqual({
    name: place.name,
    address: place.address,
    latitude: place.latitude,
    longitude: place.longitude,
  });
  expect(
    placePatch(
      "Entrada elegida por mí",
      place,
      "Café de prueba uno, Bogotá, Colombia",
    ),
  ).not.toHaveProperty("name");
});
it("keeps the written door address but requires manual confirmation for a street centroid", () => {
  const place = {
    id: "road",
    kind: "road" as const,
    match: "approximate" as const,
    name: "Calle 64",
    address: "Calle 64, Bogotá",
    latitude: 4.65,
    longitude: -74.06,
  };
  expect(placePatch("", place, "", "Calle 64 # 4a-85")).toEqual({
    name: "Calle 64 # 4a-85",
    address: "Calle 64 # 4a-85",
    latitude: null,
    longitude: null,
  });
});
it("replaces an old business name on manual fallback and preserves a personalized meeting name", () => {
  expect(
    manualPlacePatch(
      "Andrés D.C.",
      "Andrés D.C., Colombia",
      "Calle 64 # 4a-85",
    ),
  ).toEqual({
    name: "Calle 64 # 4a-85",
    address: "Calle 64 # 4a-85",
    latitude: null,
    longitude: null,
  });
  expect(
    manualPlacePatch(
      "Entrada elegida por mí",
      "Andrés D.C., Colombia",
      "Calle 64 # 4a-85",
    ),
  ).toEqual({
    address: "Calle 64 # 4a-85",
    latitude: null,
    longitude: null,
  });
});
