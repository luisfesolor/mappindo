import { afterEach, expect, it, vi } from "vitest";
import { fetchPlaces, parsePlaces } from "@/modules/maps/client-search";
import { observeMapLoad, type MapLoadState } from "@/modules/maps/load-state";
const place = {
  id: "museum",
  name: "Museo del Oro",
  address: "Museo del Oro, Colombia",
  latitude: 4.6018,
  longitude: -74.0718,
};
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it("autocomplete consumes the API's direct MapPlace array and passes cancellation", async () => {
  const request = vi.fn().mockResolvedValue(Response.json([place]));
  vi.stubGlobal("fetch", request);
  const controller = new AbortController();
  expect(
    await fetchPlaces(" museo del oro ", "Bogotá", controller.signal),
  ).toEqual([place]);
  expect(request).toHaveBeenCalledWith(
    "/api/maps/search?q=museo+del+oro&city=Bogot%C3%A1",
    { cache: "no-store", signal: controller.signal },
  );
});
it("distinguishes empty results from broken contracts", () => {
  expect(parsePlaces([])).toEqual([]);
  expect(() => parsePlaces({ results: [place] })).toThrow();
  expect(() => parsePlaces({ places: [place] })).toThrow();
  expect(() => parsePlaces([{ ...place, latitude: null }])).toThrow();
  expect(parsePlaces(Array.from({ length: 8 }, () => place))).toHaveLength(5);
});
it("does not expose provider error payloads", async () => {
  vi.stubGlobal(
    "fetch",
    vi
      .fn()
      .mockResolvedValue(new Response("internal details", { status: 503 })),
  );
  await expect(
    fetchPlaces("museo", "Bogotá", new AbortController().signal),
  ).rejects.toThrow("La búsqueda no está disponible.");
});
it("rejects a late response even when the transport ignores cancellation", async () => {
  let finish!: (response: Response) => void;
  vi.stubGlobal(
    "fetch",
    vi.fn(
      () =>
        new Promise<Response>((resolve) => {
          finish = resolve;
        }),
    ),
  );
  const previous = new AbortController();
  const pending = fetchPlaces("lugar anterior", "Bogotá", previous.signal);
  const rejected = expect(pending).rejects.toMatchObject({
    name: "AbortError",
  });
  previous.abort();
  finish(Response.json([place]));
  await rejected;
});
function source() {
  const events = new Map<string, Set<() => void>>();
  return {
    on(name: string, fn: () => void) {
      if (!events.has(name)) events.set(name, new Set());
      events.get(name)!.add(fn);
    },
    off(name: string, fn: () => void) {
      events.get(name)?.delete(fn);
    },
    loaded: vi.fn(() => false),
    resize: vi.fn(),
    emit(name: string) {
      events.get(name)?.forEach((fn) => fn());
    },
  };
}
it("does not treat partial errors as fatal before or after load", () => {
  vi.useFakeTimers();
  const map = source(),
    states: MapLoadState[] = [];
  const stop = observeMapLoad(map, (s) => states.push(s));
  map.emit("error");
  expect(states).toEqual([]);
  map.emit("style.load");
  expect(map.resize).toHaveBeenCalledOnce();
  map.emit("load");
  map.emit("error");
  vi.advanceTimersByTime(16000);
  expect(states).toEqual(["ready"]);
  stop();
});
it("reports a load timeout and recovers when load eventually arrives", () => {
  vi.useFakeTimers();
  const map = source(),
    states: MapLoadState[] = [];
  const stop = observeMapLoad(map, (s) => states.push(s));
  vi.advanceTimersByTime(14999);
  expect(states).toEqual([]);
  vi.advanceTimersByTime(1);
  expect(states).toEqual(["fatal"]);
  map.emit("load");
  expect(states).toEqual(["fatal", "ready"]);
  stop();
});
it("cleans timers/listeners on unmount and accepts a loaded idle event", () => {
  vi.useFakeTimers();
  const map = source(),
    change = vi.fn();
  const stop = observeMapLoad(map, change);
  map.loaded.mockReturnValue(true);
  map.emit("idle");
  expect(change).toHaveBeenCalledWith("ready");
  stop();
  change.mockClear();
  map.emit("load");
  vi.advanceTimersByTime(20000);
  expect(change).not.toHaveBeenCalled();
});
