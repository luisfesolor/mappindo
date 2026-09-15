import { z } from "zod";
export const coordinate = z.tuple([
  z.number().min(-180).max(180),
  z.number().min(-90).max(90),
]);
export const routeInput = z
  .object({ coordinates: z.array(coordinate).min(2).max(50) })
  .strict();
const metric = z.object({
  distance: z.number().nonnegative(),
  duration: z.number().nonnegative(),
});
export const walkingRoute = metric.extend({
  geometry: z.object({
    type: z.literal("LineString"),
    coordinates: z.array(coordinate).min(2).max(100000),
  }),
  segments: z.array(metric).min(1).max(49),
});
export type WalkingRoute = z.infer<typeof walkingRoute>;
export const ROUTE_UNAVAILABLE =
  "Mostramos la ubicación de las paradas; la ruta peatonal no está disponible en este momento.";
export function routeDistance(meters: number) {
  return meters < 1000
    ? `${Math.round(meters)} m`
    : `${(meters / 1000).toLocaleString("es-CO", { maximumFractionDigits: 1 })} km`;
}
export function routeDuration(seconds: number) {
  const minutes = Math.round(seconds / 60);
  return minutes < 60
    ? `${minutes} min`
    : `${Math.floor(minutes / 60)} h${minutes % 60 ? ` ${minutes % 60} min` : ""}`;
}
