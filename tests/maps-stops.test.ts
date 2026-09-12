import { expect, it } from "vitest";
import {
  patchStop,
  reorderStops,
  removeStop,
} from "@/modules/maps/stop-editor";
import { placePatch } from "@/modules/maps/types";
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
