import { config } from "dotenv";
import { writeFile } from "node:fs/promises";
import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { searchPlaces } from "@/modules/maps/maptiler";

// Explicit opt-in: real, read-only provider calls, at most two requests per query.
// Does not open a database, save a plan, print credentials or print authenticated URLs.
describe.skipIf(process.env.MAPPINDO_MAPS_PROVIDER_TEST !== "1")(
  "real MapTiler coverage",
  () => {
    it("records bounded Colombian address and business coverage separately from mocks", async () => {
      config({
        path: [".env.development.local", ".env.local", ".env"],
        quiet: true,
      });
      const origin = new URL(process.env.APP_ORIGIN!);
      expect(["localhost", "127.0.0.1"]).toContain(origin.hostname);
      expect(process.env.MAPTILER_GEOCODING_KEY).toBeTruthy();
      const originalFetch = globalThis.fetch;
      let observed: unknown[] = [];
      const evidence: unknown[] = [];
      vi.stubGlobal("fetch", async (input: URL, init: RequestInit) => {
        const response = await originalFetch(input, init);
        const body = response.ok ? await response.clone().json() : {};
        observed.push({
          status: response.status,
          features: (body.features ?? []).map(
            (feature: Record<string, unknown>) => ({
              name: feature.text_es ?? feature.text,
              address: feature.address,
              label: feature.place_name,
              types: feature.place_type,
              center: feature.center,
              relevance: feature.relevance,
            }),
          ),
        });
        return response;
      });
      try {
        for (const [query, city] of [
          ["Calle107#51-14", "Bogotá"],
          ["Cl. 107 # 51-14", "Bogotá"],
          ["Calle 64 # 4a-85", "Bogotá"],
          ["Andrés DC, Bogotá", "Bogotá"],
          ["Café San Alberto, Cartagena", "Cartagena"],
        ]) {
          observed = [];
          try {
            const results = await searchPlaces({ query, city });
            const record = {
              source: "real MapTiler",
              checkedAt: new Date().toISOString(),
              query,
              city,
              requests: observed,
              results,
            };
            evidence.push(record);
            console.info(JSON.stringify(record));
            expect(observed.length).toBeLessThanOrEqual(2);
            if (query.includes("107"))
              expect(results[0]).toMatchObject({
                name: "Calle 107 # 51-14",
                kind: "address",
                latitude: 4.696529,
                longitude: -74.061264,
              });
            if (query.startsWith("Andrés"))
              expect(results).toMatchObject([
                { name: "Andrés D.C.", kind: "poi" },
              ]);
          } catch {
            evidence.push({
              source: "real MapTiler",
              query,
              city,
              requests: observed,
              unavailable: true,
            });
            throw new Error(
              "MapTiler no disponible; revisar la evidencia sin credenciales.",
            );
          }
        }
      } finally {
        vi.unstubAllGlobals();
        if (process.env.MAPPINDO_MAPS_REPORT)
          await writeFile(
            process.env.MAPPINDO_MAPS_REPORT,
            JSON.stringify(evidence, null, 2),
          );
      }
    }, 60000);
  },
);
