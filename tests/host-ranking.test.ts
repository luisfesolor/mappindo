import { expect, it } from "vitest";
import {
  rankHosts,
  weightedRating,
  planCountLabel,
  type HostReputation,
} from "@/modules/reviews/ranking";
import { reputationLabel } from "@/modules/reviews/domain";
const host = (
  id: string,
  average: number | null,
  count: number,
  publishedPlans = 1,
): HostReputation => ({ id, displayName: id, average, count, publishedPlans });
it("uses a three-review global prior rather than a raw average", () => {
  const single = host("Single", 5, 1),
    established = host("Established", 4.8, 30);
  expect(weightedRating(single, 4)).toBe(4.25);
  expect(rankHosts([single, established], 4)[0]).toBe(established);
});
it("uses review count when weighted ratings tie", () => {
  const a = host("A", 4, 1, 10),
    b = host("B", 4, 12);
  expect(rankHosts([a, b], 4)).toEqual([b, a]);
});
it("uses published plans then names for ties, retaining unreviewed profiles", () => {
  const a = host("A", null, 0),
    b = host("B", null, 0),
    c = host("C", null, 0, 2),
    r = host("Reviewed", 1, 1);
  expect(rankHosts([b, a, c, r], 4)).toEqual([r, c, a, b]);
  expect(weightedRating(a, 4)).toBeNull();
  expect(rankHosts([host("B", 4, 2, 1), host("A", 4, 2, 2)], 4)[0].id).toBe(
    "A",
  );
});
it("formats actual reputation and singular/plural plans", () => {
  expect(reputationLabel(4.9, 12)).toBe("4,9 · 12 reseñas");
  expect(reputationLabel(5, 1)).toBe("5,0 · 1 reseña");
  expect(reputationLabel(null, 0)).toBeNull();
  expect(planCountLabel(1)).toBe("1 plan");
  expect(planCountLabel(2)).toBe("2 planes");
});
