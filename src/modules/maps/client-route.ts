import { walkingRoute, type WalkingRoute } from "./route-data";
const requests = new Map<
  string,
  { expires: number; promise: Promise<WalkingRoute | null> }
>();
// Reuse in-flight requests (including React Strict Mode) and short-lived results; no retries or polling.
export function publicWalkingRoute(coordinates: number[][]) {
  const key = JSON.stringify(coordinates);
  const previous = requests.get(key);
  if (previous && previous.expires > Date.now()) return previous.promise;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  const promise = Promise.resolve()
    .then(() =>
      fetch("/api/maps/route", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coordinates }),
        signal: controller.signal,
      }),
    )
    .then(async (response) => {
      if (!response.ok) return null;
      const parsed = walkingRoute.safeParse(await response.json());
      return parsed.success &&
        parsed.data.segments.length === coordinates.length - 1
        ? parsed.data
        : null;
    })
    .catch(() => null)
    .finally(() => clearTimeout(timeout));
  if (requests.size >= 40) requests.delete(requests.keys().next().value!);
  requests.set(key, { expires: Date.now() + 300000, promise });
  return promise;
}
