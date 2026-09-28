import { beforeEach, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({
  count: vi.fn(),
  findMany: vi.fn(),
  reputation: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: () => ({ tour: mock, $queryRaw: mock.reputation }),
}));
import { discover } from "@/modules/tours/discovery";
import { pageNumber, paginationItems } from "@/lib/pagination";
const plan = (i: number) => ({
  id: String(i).padStart(3, "0"),
  name: "Café local",
  description: "Sabores",
  city: "Bogotá",
  area: "Centro",
  categoryId: "coffee",
  priceCop: i,
  publishedAt: new Date(2026, 0, 1),
});
beforeEach(() => vi.resetAllMocks());
describe("catalog pages", () => {
  for (const total of [0, 1, 5, 6, 7, 8, 9, 10, 18, 19, 67]) {
    const size = 9;
      it(`${total} rows, size 9: complete access without duplicate rows`, async () => {
        const rows = Array.from({ length: total }, (_, i) => plan(i));
        mock.count.mockResolvedValue(total);
        mock.findMany.mockImplementation(async (args) =>
          args.include
            ? rows.filter((p) => args.where.id.in.includes(p.id))
            : rows.slice(args.skip ?? 0, (args.skip ?? 0) + args.take),
        );
        const ids: string[] = [];
        for (
          let page = 1;
          page <= Math.max(1, Math.ceil(total / size));
          page++
        ) {
          const result = await discover({
            page: String(page),
          });
          expect(result.total).toBe(total);
          expect(result.page).toBe(page);
          expect(result.tours.length).toBeLessThanOrEqual(size);
          ids.push(...result.tours.map((p) => p.id));
        }
        expect(ids).toEqual(rows.map((p) => p.id));
        expect(new Set(ids).size).toBe(total);
      });
  }
  it("ranks accent-insensitive results before slicing beyond row 60", async () => {
    const rows = Array.from({ length: 67 }, (_, i) => plan(i));
    mock.findMany.mockImplementation(async (args) =>
      args.include ? rows.filter((p) => args.where.id.in.includes(p.id)) : rows,
    );
    const result = await discover({
      q: "cafe",
      destination: "Bogota",
      sort: "price",
      page: "8",
    });
    expect(result.total).toBe(67);
    expect(result.tours.map((p) => p.id)).toEqual(
      rows.slice(63, 67).map((p) => p.id),
    );
    const relationQuery = mock.findMany.mock.calls.find(
      ([arg]) => arg.include,
    )![0];
    expect(relationQuery.where.id.in).toHaveLength(4);
    expect(relationQuery.images).toBeUndefined();
    expect(mock.count).not.toHaveBeenCalled();
  });
  it("keeps hard filters identical and clamps a page above the last", async () => {
    mock.count.mockResolvedValue(10);
    mock.findMany.mockResolvedValue([]);
    const result = await discover({
      category: "coffee",
      sort: "price",
      page: "99",
    });
    expect(result.page).toBe(2);
    const args = mock.findMany.mock.calls[0][0];
    expect(args.where).toEqual(mock.count.mock.calls[0][0].where);
    expect(args).toMatchObject({
      skip: 9,
      take: 9,
      orderBy: [{ priceCop: "asc" }, { id: "asc" }],
    });
  });
  it("validates URL values and limits page-number controls", () => {
    for (const value of [
      undefined,
      "0",
      "-1",
      "2.5",
      "abc",
      "Infinity",
      ["2"],
      "9007199254740992",
    ])
      expect(pageNumber(value)).toBe(1);
    expect(pageNumber("12")).toBe(12);
    expect(paginationItems(50, 100)).toEqual([
      1,
      "gap",
      49,
      50,
      51,
      "gap",
      100,
    ]);
  });
});
