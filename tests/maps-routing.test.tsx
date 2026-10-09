import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
const limit = vi.hoisted(() => vi.fn());
vi.mock("@/lib/rate-limit", () => ({ limitPublicRequest: limit }));
import { calculateWalkingRoute, normalizeRoute } from "@/modules/maps/routing";
import {
  routeInput,
  routeDistance,
  routeDuration,
  ROUTE_UNAVAILABLE,
} from "@/modules/maps/route-data";
import { POST } from "@/app/api/maps/route/route";
import { publicWalkingRoute } from "@/modules/maps/client-route";
import { PlanTimeline } from "@/components/plan-timeline";
import { RouteMap } from "@/components/route-map";
import { DomainError } from "@/lib/errors";
const coordinates = [
  [-74.072, 4.601],
  [-74.07, 4.603],
  [-74.069, 4.606],
];
const raw = {
  features: [
    {
      geometry: { type: "LineString", coordinates },
      properties: {
        summary: { distance: 1550, duration: 780 },
        segments: [
          { distance: 550, duration: 300, steps: ["private provider details"] },
          { distance: 1000, duration: 480 },
        ],
      },
    },
  ],
};
beforeEach(() => {
  vi.stubEnv("OPENROUTESERVICE_API_KEY", "test-secret-only");
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  limit.mockReset().mockResolvedValue(undefined);
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("normalizes total and per-leg metrics without raw provider instructions", () => {
  expect(normalizeRoute(raw, 3)).toEqual({
    geometry: { type: "LineString", coordinates },
    distance: 1550,
    duration: 780,
    segments: [
      { distance: 550, duration: 300 },
      { distance: 1000, duration: 480 },
    ],
  });
  expect(() => normalizeRoute(raw, 4)).toThrow();
  expect(() => normalizeRoute({ features: [] }, 3)).toThrow();
});
it("ends a stalled client request after ten seconds without AbortSignal.timeout", async () => {
  vi.useFakeTimers();
  vi.stubGlobal(
    "fetch",
    vi.fn(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          init.signal.addEventListener("abort", () =>
            reject(new Error("aborted")),
          );
        }),
    ),
  );
  try {
    const result = publicWalkingRoute([
      [10, 10],
      [11, 11],
    ]);
    await vi.advanceTimersByTimeAsync(10000);
    expect(await result).toBeNull();
  } finally {
    vi.useRealTimers();
  }
});
it("falls back when fetch throws synchronously", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn(() => {
      throw new Error("network unavailable");
    }),
  );
  await expect(
    publicWalkingRoute([
      [12, 12],
      [13, 13],
    ]),
  ).resolves.toBeNull();
});
it.each([
  [],
  [[0, 0]],
  Array(51).fill([0, 0]),
  [
    [181, 0],
    [0, 0],
  ],
  [
    [0, 91],
    [0, 0],
  ],
  [
    [null, 0],
    [0, 0],
  ],
  [
    [Infinity, 0],
    [0, 0],
  ],
])("rejects invalid waypoints", (points) =>
  expect(routeInput.safeParse({ coordinates: points }).success).toBe(false),
);
it("sends one ordered foot-walking request with server authorization", async () => {
  const fetcher = vi.fn().mockResolvedValue(Response.json(raw));
  vi.stubGlobal("fetch", fetcher);
  await calculateWalkingRoute({ coordinates });
  expect(fetcher).toHaveBeenCalledOnce();
  const [url, init] = fetcher.mock.calls[0];
  expect(url).toBe(
    "https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson",
  );
  expect(JSON.parse(init.body).coordinates).toEqual(coordinates);
  expect(init.headers.Authorization).toBe("test-secret-only");
  expect(init.signal).toBeInstanceOf(AbortSignal);
});
it("missing key never requests provider", async () => {
  vi.stubEnv("OPENROUTESERVICE_API_KEY", "");
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  await expect(calculateWalkingRoute({ coordinates })).rejects.toThrow(
    ROUTE_UNAVAILABLE,
  );
  expect(fetcher).not.toHaveBeenCalled();
});
it.each(["provider", "timeout", "invalid"])(
  "sanitizes %s failures",
  async (mode) => {
    vi.stubGlobal(
      "fetch",
      mode === "timeout"
        ? vi.fn().mockRejectedValue(new Error("test-secret-only"))
        : vi
            .fn()
            .mockResolvedValue(
              mode === "provider"
                ? new Response("test-secret-only", { status: 429 })
                : Response.json({ features: [] }),
            ),
    );
    await expect(calculateWalkingRoute({ coordinates })).rejects.toThrow(
      ROUTE_UNAVAILABLE,
    );
  },
);
const request = (body: unknown, origin = "http://localhost:3000") =>
  new Request("http://localhost:3000/api/maps/route", {
    method: "POST",
    headers: { origin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
it("public API validates origin, size and coordinates before spending routing quota", async () => {
  expect(
    (await POST(request({ coordinates }, "https://evil.test"))).status,
  ).toBe(403);
  expect((await POST(request({ coordinates: [[0, 0]] }))).status).toBe(422);
  expect((await POST(request({ junk: "x".repeat(9000) }))).status).toBe(413);
  expect(limit).not.toHaveBeenCalled();
});
it("API normalizes output and enforces its public budget", async () => {
  vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(raw)));
  const result = await POST(request({ coordinates }));
  expect(result.status).toBe(200);
  expect(await result.json()).toEqual(normalizeRoute(raw, 3));
  expect(limit).toHaveBeenCalledWith(expect.any(Request), "maps-route", 10, 30);
  limit.mockRejectedValue(new DomainError("Espera un minuto", 429));
  expect((await POST(request({ coordinates }))).status).toBe(429);
});
it("public client deduplicates calls and discards invalid/failing routes", async () => {
  const fetcher = vi
    .fn()
    .mockResolvedValue(Response.json(normalizeRoute(raw, 3)));
  vi.stubGlobal("fetch", fetcher);
  const [a, b] = await Promise.all([
    publicWalkingRoute(coordinates),
    publicWalkingRoute(coordinates),
  ]);
  expect(a).toEqual(b);
  expect(fetcher).toHaveBeenCalledOnce();
  fetcher.mockResolvedValue(new Response("oops", { status: 503 }));
  expect(
    await publicWalkingRoute([
      [1, 1],
      [2, 2],
    ]),
  ).toBeNull();
});
it.each([
  [550, "550 m"],
  [2800, "2,8 km"],
  [1000, "1 km"],
])("formats distance %s", (value, text) =>
  expect(routeDistance(value)).toBe(text),
);
it.each([
  [2280, "38 min"],
  [4320, "1 h 12 min"],
  [3600, "1 h"],
])("formats duration %s", (value, text) =>
  expect(routeDuration(value)).toBe(text),
);
it("timeline exposes active stop, meeting point and only real segment metrics", () => {
  const stops = coordinates.map(([longitude, latitude], i) => ({
    id: String(i),
    name: `Parada ${i + 1}`,
    address: "",
    description: "",
    durationMinutes: 20,
    longitude,
    latitude,
  }));
  const html = renderToStaticMarkup(
    <PlanTimeline
      stops={stops}
      activeStop={1}
      onActiveStop={() => {}}
      segments={normalizeRoute(raw, 3).segments}
    />,
  );
  expect(html).toContain('aria-current="step"');
  expect(html).toContain("Punto de encuentro");
  expect(html).toContain("550 m");
  expect(html).toContain("5 min");
  expect(renderToStaticMarkup(<PlanTimeline stops={stops} />)).not.toContain(
    "hasta la siguiente parada",
  );
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  renderToStaticMarkup(<RouteMap stops={stops} />);
  expect(fetcher).not.toHaveBeenCalled();
});
it.each([true, false])("exposes a named map region before its deferred initialization (public: %s)", (publicMode) => {
  vi.stubEnv("NEXT_PUBLIC_MAP_STYLE_URL", "https://maps.example.test/style.json");
  const stops = coordinates.map(([longitude, latitude], i) => ({
    name: `Parada ${i + 1}`, address: "", description: "", durationMinutes: 20, longitude, latitude,
  }));
  const fetcher = vi.fn();
  vi.stubGlobal("fetch", fetcher);
  const html = renderToStaticMarkup(<RouteMap stops={stops} publicMode={publicMode} />);
  expect(html).toMatch(/<div\b[^>]*role="region"[^>]*aria-label="Mapa del recorrido"/);
  expect(fetcher).not.toHaveBeenCalled();
});
