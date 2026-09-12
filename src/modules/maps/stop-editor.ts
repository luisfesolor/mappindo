import type { StopInput } from "@/modules/tours/schema";
export function patchStop(
  stops: StopInput[],
  keys: string[],
  key: string,
  patch: Partial<StopInput>,
) {
  return stops.map((stop, i) =>
    keys[i] === key ? { ...stop, ...patch } : stop,
  );
}
export function reorderStops(
  stops: StopInput[],
  keys: string[],
  from: number,
  to: number,
) {
  if (from < 0 || to < 0 || from >= stops.length || to >= stops.length)
    return { stops, keys };
  const nextStops = [...stops],
    nextKeys = [...keys];
  [nextStops[from], nextStops[to]] = [nextStops[to], nextStops[from]];
  [nextKeys[from], nextKeys[to]] = [nextKeys[to], nextKeys[from]];
  return { stops: nextStops, keys: nextKeys };
}
export function removeStop(
  stops: StopInput[],
  keys: string[],
  key: string,
  active: string,
) {
  const index = keys.indexOf(key);
  if (index < 0 || stops.length <= 1) return { stops, keys, active };
  const nextKeys = keys.filter((k) => k !== key);
  return {
    stops: stops.filter((_, i) => i !== index),
    keys: nextKeys,
    active:
      active === key ? nextKeys[Math.min(index, nextKeys.length - 1)] : active,
  };
}
