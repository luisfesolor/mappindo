// MVP prior: three reviews at the global visible-review average.
export const REPUTATION_PRIOR = 3;
export type HostReputation = {
  id: string;
  displayName: string;
  average: number | null;
  count: number;
  publishedPlans: number;
};
export function weightedRating(
  host: Pick<HostReputation, "count" | "average">,
  globalAverage: number,
) {
  return host.count && host.average !== null
    ? (host.count * host.average + REPUTATION_PRIOR * globalAverage) /
        (host.count + REPUTATION_PRIOR)
    : null;
}
export function rankHosts<T extends HostReputation>(
  hosts: T[],
  globalAverage: number,
) {
  return [...hosts].sort(
    (a, b) =>
      Number(b.count > 0) - Number(a.count > 0) ||
      (weightedRating(b, globalAverage) ?? 0) -
        (weightedRating(a, globalAverage) ?? 0) ||
      b.count - a.count ||
      b.publishedPlans - a.publishedPlans ||
      a.displayName.localeCompare(b.displayName, "es") ||
      a.id.localeCompare(b.id),
  );
}
export function planCountLabel(count: number) {
  return `${count} ${count === 1 ? "plan" : "planes"}`;
}
