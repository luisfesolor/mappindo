import { cityOptions } from "@/modules/tours/cities";
import { normalizeSearch } from "@/modules/tours/search";
type Bounds = [number, number, number, number];
export type CityContext = {
  name: string;
  center: [number, number];
  bbox: Bounds;
};
const geography: Record<
  (typeof cityOptions)[number],
  { center: [number, number]; bbox: Bounds }
> = {
  Bogotá: { center: [-74.0721, 4.711], bbox: [-74.25, 4.45, -73.95, 4.88] },
  Medellín: { center: [-75.5812, 6.2442], bbox: [-75.72, 6.09, -75.45, 6.4] },
  Cartagena: { center: [-75.4794, 10.391], bbox: [-75.6, 10.25, -75.35, 10.6] },
  Cali: { center: [-76.532, 3.4516], bbox: [-76.65, 3.3, -76.4, 3.6] },
  "Santa Marta": {
    center: [-74.199, 11.2408],
    bbox: [-74.3, 11.08, -74.02, 11.36],
  },
};
export function cityContext(value: string): CityContext | null {
  const name = cityOptions.find(
    (c) => normalizeSearch(c) === normalizeSearch(value),
  );
  return name ? { name, ...geography[name] } : null;
}
