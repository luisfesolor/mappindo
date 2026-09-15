import "server-only";
import { z } from "zod";
import { DomainError } from "@/lib/errors";
import { routeInput, walkingRoute, ROUTE_UNAVAILABLE } from "./route-data";
const responseSchema = z.object({
  features: z
    .array(
      z.object({
        geometry: walkingRoute.shape.geometry,
        properties: z.object({
          summary: z.object({
            distance: z.number().nonnegative(),
            duration: z.number().nonnegative(),
          }),
          segments: walkingRoute.shape.segments,
        }),
      }),
    )
    .length(1),
});
export function normalizeRoute(raw: unknown, pointCount: number) {
  const feature = responseSchema.parse(raw).features[0];
  const result = walkingRoute.parse({
    geometry: feature.geometry,
    ...feature.properties.summary,
    segments: feature.properties.segments,
  });
  if (result.segments.length !== pointCount - 1)
    throw new Error("Incomplete route");
  return result;
}
export async function calculateWalkingRoute(input: unknown) {
  const { coordinates } = routeInput.parse(input);
  const key = process.env.OPENROUTESERVICE_API_KEY;
  if (!key) throw new DomainError(ROUTE_UNAVAILABLE, 503);
  try {
    const response = await fetch(
      "https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson",
      {
        method: "POST",
        headers: { Authorization: key, "Content-Type": "application/json" },
        body: JSON.stringify({ coordinates }),
        signal: AbortSignal.timeout(8000),
        cache: "no-store",
      },
    );
    if (!response.ok) throw new Error("Unavailable");
    return normalizeRoute(await response.json(), coordinates.length);
  } catch {
    // Never propagate provider bodies, authenticated headers or transport errors.
    throw new DomainError(ROUTE_UNAVAILABLE, 503);
  }
}
