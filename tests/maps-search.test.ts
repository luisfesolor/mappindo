import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ actor: vi.fn(), limit: vi.fn() }));
vi.mock("@/modules/auth/authorization", () => ({ providerActor: mocks.actor }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: mocks.limit }));
import { DomainError } from "@/lib/errors";
import { cityContext } from "@/modules/maps/city-context";
import {
  normalizePlaces,
  normalizeAddressQuery,
  searchPlaces,
  validateSearch,
} from "@/modules/maps/maptiler";
import { GET } from "@/app/api/maps/search/route";
const city = cityContext("Medellín")!;
it.each([
  ["Calle 64 # 4a-85", "Calle 64 # 4a-85"],
  ["Calle 64 4a - 85", "Calle 64 # 4a-85"],
  ["Calle 64 Bis Sur 4a – 85", "Calle 64 Bis Sur # 4a-85"],
  ["Carrera 7a Norte # 12b — 30", "Carrera 7a Norte # 12b-30"],
  ["Calle107#51-14", "Calle 107 # 51-14"],
  ["cl.107 #51-14", "Calle 107 # 51-14"],
  ["CR 7 # 12-30", "Carrera 7 # 12-30"],
  ["kr7A bis sur 12b-30", "Carrera 7A bis sur # 12b-30"],
  ["dg. 40 # 7-12", "Diagonal 40 # 7-12"],
  ["tv24 # 60-15", "Transversal 24 # 60-15"],
  ["trv. 24 Norte # 60-15", "Transversal 24 Norte # 60-15"],
  ["Av. Cra. 19 # 107-15", "Avenida Carrera 19 # 107-15"],
  ["avenida cl 26 68b-20", "Avenida Calle 26 # 68b-20"],
  ["Calle 107 B bis Sur # 51 A-14", "Calle 107B bis Sur # 51A-14"],
  ["Carrerra 107 # 51-14", "Carrerra 107 # 51-14"],
])("preserves letters and qualifiers: %s", (input, expected) => {
  expect(normalizeAddressQuery(input)).toBe(expected);
});
const poi = {
  id: "one",
  text: "Plaza Botero",
  place_name: "Plaza Botero, Colombia",
  center: [-75.5686, 6.2525],
};
beforeEach(() => {
  mocks.actor.mockResolvedValue({ id: "provider-test" });
  mocks.limit.mockResolvedValue(undefined);
  vi.stubEnv("MAPTILER_GEOCODING_KEY", crypto.randomUUID());
  vi.stubEnv("APP_ORIGIN", "https://mappindo.example.test:443/some/path");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});
describe("maps normalization and city context", () => {
  it("normalizes a neutral place and preserves only supplied address", () => {
    expect(normalizePlaces({ features: [poi] }, city)).toEqual([
      {
        id: "one",
        name: "Plaza Botero",
        address: "Plaza Botero, Colombia",
        longitude: -75.5686,
        latitude: 6.2525,
      },
    ]);
    expect(
      normalizePlaces(
        {
          features: [
            {
              text: "Referencia",
              geometry: { type: "Point", coordinates: poi.center },
            },
          ],
        },
        city,
      )[0].address,
    ).toBe("");
  });
  it("discards missing coordinates, missing names and points outside city bounds", () => {
    expect(
      normalizePlaces(
        {
          features: [
            { text: "Nada" },
            { center: poi.center },
            { ...poi, center: [-74.07, 4.71] },
            { ...poi, center: [null, null] },
          ],
        },
        city,
      ),
    ).toEqual([]);
  });
  it("deduplicates equivalent nearby names and caps results at five", () => {
    const features = [
      poi,
      {
        ...poi,
        id: "duplicate",
        text: "PLÁZA BOTERO",
        center: [-75.56861, 6.25251],
      },
      ...Array.from({ length: 8 }, (_, i) => ({
        ...poi,
        id: String(i),
        text: `Museo ${i}`,
      })),
    ];
    const places = normalizePlaces({ features }, city);
    expect(places).toHaveLength(5);
    expect(places.filter((p) => p.name === "Plaza Botero")).toHaveLength(1);
  });
  it("supports the five catalog cities with canonical accent-insensitive matching", () => {
    for (const name of [
      "bogota",
      "MEDELLIN",
      "Cartagena",
      "Cali",
      "Santa Marta",
    ])
      expect(cityContext(name)).not.toBeNull();
    expect(cityContext("Atlantis")).toBeNull();
    expect(() => validateSearch({ query: "Museo", city: "Atlantis" })).toThrow(
      "Ciudad no soportada",
    );
  });
  it.each(["ab", "  a  ", "x".repeat(121)])(
    "rejects invalid queries",
    (query) => {
      expect(() => validateSearch({ query, city: city.name })).toThrow(
        "Consulta inválida",
      );
    },
  );
});
describe("server geocoding boundary", () => {
  it("merges the observed Plaza Botero entrances but keeps distant namesakes", () => {
    const result = normalizePlaces(
      {
        features: [
          { ...poi, center: [-75.56863891505805, 6.251846972881592] },
          {
            ...poi,
            id: "entrance",
            center: [-75.56816518306732, 6.252687676511329],
          },
          {
            ...poi,
            id: "distant",
            center: [-75.58863891505805, 6.271846972881592],
          },
        ],
      },
      city,
    );
    expect(result.map((p) => p.id)).toEqual(["one", "distant"]);
  });
  it("sends scoped Spanish autocomplete with timeout and no-store", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(Response.json({ features: [poi] }));
    vi.stubGlobal("fetch", fetcher);
    expect(
      await searchPlaces({ query: "Plaza Botero", city: city.name }),
    ).toHaveLength(1);
    const [url, options] = fetcher.mock.calls[0] as [URL, RequestInit];
    expect(
      Object.fromEntries([...url.searchParams].filter(([k]) => k !== "key")),
    ).toEqual({
      country: "co",
      language: "es",
      proximity: city.center.join(","),
      bbox: city.bbox.join(","),
      autocomplete: "true",
      limit: "10",
      types: "address,road,poi",
    });
    expect(options.cache).toBe("no-store");
    expect(options.headers).toEqual({
      Origin: "https://mappindo.example.test",
    });
    expect(options.signal).toBeInstanceOf(AbortSignal);
  });
  it.each(["", "file:///tmp/app", "not-a-url"])(
    "rejects an unavailable app origin without contacting MapTiler: %s",
    async (value) => {
      vi.stubEnv("APP_ORIGIN", value);
      const fetcher = vi.fn();
      vi.stubGlobal("fetch", fetcher);
      await expect(
        searchPlaces({ query: "Plaza", city: city.name }),
      ).rejects.toMatchObject({
        status: 503,
        message:
          "Servicio temporalmente no disponible. Puedes ubicar el punto en el mapa.",
      });
      expect(fetcher).not.toHaveBeenCalled();
    },
  );
  it.each(["network", "timeout", "http"])(
    "masks provider failures: %s",
    async (kind) => {
      vi.stubGlobal(
        "fetch",
        kind === "http"
          ? vi
              .fn()
              .mockResolvedValue(
                new Response("provider internals", { status: 500 }),
              )
          : vi.fn().mockRejectedValue(new Error(kind)),
      );
      const response = await GET(
        new Request("http://localhost/api/maps/search?q=Plaza&city=Medellin"),
      );
      expect(response.status).toBe(503);
      expect(response.headers.get("Cache-Control")).toBe("no-store");
      expect(await response.json()).toEqual({
        error:
          "Servicio temporalmente no disponible. Puedes ubicar el punto en el mapa.",
      });
    },
  );
  it("handles missing configuration safely", async () => {
    vi.stubEnv("MAPTILER_GEOCODING_KEY", "");
    await expect(
      searchPlaces({ query: "Plaza", city: city.name }),
    ).rejects.toMatchObject({ status: 503 });
  });
  it.each([401, 403])(
    "denies unauthorized requests before contacting MapTiler: %s",
    async (status) => {
      const fetcher = vi.fn();
      vi.stubGlobal("fetch", fetcher);
      mocks.actor.mockRejectedValue(new DomainError("Sin acceso", status));
      expect(
        (
          await GET(
            new Request(
              "http://localhost/api/maps/search?q=Plaza&city=Medellin",
            ),
          )
        ).status,
      ).toBe(status);
      expect(fetcher).not.toHaveBeenCalled();
    },
  );
  it("validates query and city before charging geocoding quota", async () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    expect(
      (
        await GET(
          new Request("http://localhost/api/maps/search?q=ab&city=Medellin"),
        )
      ).status,
    ).toBe(400);
    expect(
      (
        await GET(
          new Request("http://localhost/api/maps/search?q=Plaza&city=Atlantis"),
        )
      ).status,
    ).toBe(400);
    expect(fetcher).not.toHaveBeenCalled();
    expect(mocks.limit).not.toHaveBeenCalled();
  });
  it("returns only neutral places and disables caching", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ features: [poi] })),
    );
    const r = await GET(
      new Request("http://localhost/api/maps/search?q=Plaza&city=Medellin"),
    );
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    expect(await r.json()).toEqual(normalizePlaces({ features: [poi] }, city));
  });
});

const bogota = cityContext("Bogotá")!;
const exactAddress = {
  id: "address.11503378",
  text: "Calle 107",
  text_es: "Calle 107",
  address: "51-14",
  place_type: ["address"],
  relevance: 1,
  place_name:
    "Calle 107 51-14, 111111 Bogotá Distrito Capital - Municipio, Colombia",
  center: [-74.061264, 4.696529],
};
describe("Colombian addresses", () => {
  // Provider-shaped synthetic fixtures. Live coverage is opt-in in maps-provider.integration.test.ts.
  it("matches abbreviations without exchanging street, letter or door numbers", () => {
    for (const query of ["Calle107#51-14", "CL. 107 # 51-14", "cl 107 51-14"]) {
      expect(
        normalizePlaces({ features: [exactAddress] }, bogota, query)[0],
      ).toMatchObject({ name: "Calle 107 # 51-14", kind: "address" });
    }
    expect(
      normalizePlaces(
        { features: [exactAddress] },
        bogota,
        "Calle 170 # 51-14",
      ),
    ).toEqual([]);
    expect(
      normalizePlaces(
        { features: [exactAddress] },
        bogota,
        "Calle 107a # 51-14",
      ),
    ).toEqual([]);
    expect(
      normalizePlaces(
        { features: [exactAddress] },
        bogota,
        "Calle 107 # 51-41",
      )[0],
    ).toMatchObject({ match: "approximate", name: "Calle 107 # 51-14" });
  });
  it("rejects administrative centroids and unrelated business fallbacks", () => {
    const features = [
      {
        text: "Bogotá",
        place_type: ["municipality"],
        center: [-74.061264, 4.696529],
      },
      {
        text: "Café desconocido",
        place_type: ["poi"],
        center: [-74.061264, 4.696529],
      },
      {
        text: "Café San Alberto",
        place_type: ["poi"],
        center: [-74.061264, 4.696529],
      },
      {
        text: "Café San Alberto",
        place_type: ["poi"],
        center: [-75.061264, 4.696529],
      },
    ];
    expect(
      normalizePlaces({ features }, bogota, "Café San Alberto, Bogotá"),
    ).toMatchObject([{ name: "Café San Alberto", kind: "poi" }]);
    expect(normalizePlaces({ features }, bogota, "Café inexistente")).toEqual(
      [],
    );
  });
  it("accepts the observed dotted business spelling without admitting unrelated Andres results", () => {
    // Names/types/coordinates observed on 2026-09-29; the reduced collection is a regression fixture.
    const features = [
      {
        text: "Andrés D.C.",
        place_name: "Andrés D.C., Colombia",
        place_type: ["poi"],
        center: [-74.05396867543459, 4.6660780517485945],
        relevance: 1,
      },
      {
        text: "La Plaza de Andrés",
        place_type: ["poi"],
        center: [-74.1026309877634, 4.645909572310954],
        relevance: 0.675,
      },
    ];
    expect(
      normalizePlaces({ features }, bogota, "Andrés DC, Bogotá"),
    ).toMatchObject([
      {
        name: "Andrés D.C.",
        kind: "poi",
        latitude: 4.6660780517485945,
        longitude: -74.05396867543459,
      },
    ]);
  });
  it.each([
    "Calle 107 # 51 - 14",
    "Calle 107 # 51-14",
    "Calle 107 #51-14",
    "Calle 107 51-14",
  ])("preserves house semantics: %s", (input) => {
    expect(normalizeAddressQuery(input)).toBe("Calle 107 # 51-14");
  });
  it("preserves the provider door number and distinct nearby houses", () => {
    const places = normalizePlaces(
      {
        features: [
          exactAddress,
          {
            ...exactAddress,
            id: "other",
            address: "51-32",
            place_name: "Calle 107 51-32, Bogotá, Colombia",
            center: [-74.061265, 4.69653],
          },
        ],
      },
      bogota,
      "Calle 107 # 51-14",
    );
    expect(places.map((p) => p.name)).toEqual([
      "Calle 107 # 51-14",
      "Calle 107 # 51-32",
    ]);
    expect(places[0]).toMatchObject({
      kind: "address",
      latitude: 4.696529,
      longitude: -74.061264,
    });
    expect(
      normalizePlaces(
        { features: [{ ...exactAddress, place_name: undefined }] },
        bogota,
      )[0].name,
    ).toBe("Calle 107 # 51-14");
  });
  it("ranks all candidates before capping and never invents a number on a street", () => {
    const road = {
      ...exactAddress,
      id: "road",
      address: undefined,
      place_name: "Calle 107, Bogotá",
      relevance: 0.9,
    };
    const places = normalizePlaces(
      {
        features: [
          ...Array.from({ length: 7 }, (_, i) => ({
            ...road,
            id: String(i),
            text: "Calle " + i,
            text_es: "Calle " + i,
          })),
          road,
          exactAddress,
        ],
      },
      bogota,
      "Calle 107 # 51-14",
    );
    expect(places).toHaveLength(2);
    expect(places[0].kind).toBe("address");
    expect(places[1]).toMatchObject({ name: "Calle 107", kind: "road" });
    expect(
      normalizePlaces(
        { features: [{ ...exactAddress, center: [-75, 4.69] }] },
        bogota,
      ),
    ).toEqual([]);
    expect(
      normalizePlaces(
        { features: [null, { ...exactAddress, address: {} }] },
        bogota,
      ),
    ).toEqual([]);
  });
  it.each([
    "Calle 107 # 51 - 14",
    "Calle 107 # 51-14, Bogotá",
    "Calle 107 # 51-14, Bogotá, Colombia",
    "Calle107#51-14 Bogotá",
    "CL. 107 # 51-14 Bogotá",
  ])("uses a single exact request when provider resolves %s", async (query) => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(Response.json({ features: [exactAddress] }));
    vi.stubGlobal("fetch", fetcher);
    const results = await searchPlaces({ query, city: "Bogotá" });
    expect(fetcher).toHaveBeenCalledTimes(1);
    const url = fetcher.mock.calls[0][0] as URL;
    expect(decodeURIComponent(url.pathname)).toContain(
      "Calle 107 # 51-14, Bogotá, Colombia",
    );
    expect(url.searchParams.get("bbox")).toBe(bogota.bbox.join(","));
    expect(url.searchParams.get("autocomplete")).toBe("false");
    expect(url.searchParams.get("types")).toBe("address");
    expect(JSON.stringify(results)).not.toContain(
      process.env.MAPTILER_GEOCODING_KEY,
    );
  });
  it("does not fill a specific address search with unrelated provider results", () => {
    const features = [
      "64",
      "Plus 64",
      "TransMilenio",
      "Calle 4A Bis",
      "Calle 640",
    ].map((text, i) => ({
      id: String(i),
      text,
      place_name: text + ", Bogotá, Colombia",
      place_type: [i < 2 ? "poi" : "road"],
      center: [-74.06, 4.65],
    }));
    expect(normalizePlaces({ features }, bogota, "Calle 64 # 4a-85")).toEqual(
      [],
    );
    expect(
      normalizePlaces(
        {
          features: [
            ...features,
            {
              id: "useful",
              text: "Calle 64",
              place_name: "Calle 64, Bogotá, Colombia",
              place_type: ["road"],
              center: [-74.06, 4.65],
            },
          ],
        },
        bogota,
        "Calle 64 # 4a-85",
      ),
    ).toMatchObject([{ name: "Calle 64", kind: "road" }]);
  });
  it("falls back once when exact address is absent and leaves street labeled honestly", async () => {
    const road = {
      ...exactAddress,
      address: undefined,
      place_name: "Calle 107, Bogotá",
    };
    const fetcher = vi
      .fn()
      .mockImplementation(async () => Response.json({ features: [road] }));
    vi.stubGlobal("fetch", fetcher);
    expect(
      (await searchPlaces({ query: "Calle 107 # 51-14", city: "Bogotá" }))[0],
    ).toMatchObject({ name: "Calle 107", kind: "road" });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect((fetcher.mock.calls[1][0] as URL).searchParams.get("types")).toBe(
      "address,road,poi",
    );
  });
});
