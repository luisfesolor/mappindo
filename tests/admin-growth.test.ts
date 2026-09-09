import { expect, it } from "vitest";
import { dailyCounts } from "@/modules/admin/growth";
it("groups real dates into 30 Colombian calendar days including empty days", () => {
  const start = new Date("2026-09-01T00:00:00-05:00");
  const dates = [
    new Date("2026-09-01T04:59:59Z"),
    new Date("2026-09-01T05:00:00Z"),
    new Date("2026-09-02T04:59:59Z"),
    new Date("2026-09-02T05:00:00Z"),
    new Date("2026-10-01T05:00:00Z"),
  ];
  const result = dailyCounts(dates, start);
  expect(result).toHaveLength(30);
  expect(result[0]).toEqual({ day: "2026-09-01", count: 2 });
  expect(result[1].count).toBe(1);
  expect(result[29].count).toBe(0);
  expect(result.reduce((n, d) => n + d.count, 0)).toBe(3);
});
