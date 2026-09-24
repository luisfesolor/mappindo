import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ aggregate: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: () => ({ review: mock }) }));
import { publicPlanReviews, PUBLIC_REVIEW_PAGE_SIZE } from "@/modules/reviews/queries";
import { Pagination } from "@/components/pagination";

beforeEach(() => vi.resetAllMocks());

it("shows all visible reviews after page two in stable ten-row pages", async () => {
  const ids = Array.from({ length: 25 }, (_, i) => `review-${i}`);
  mock.aggregate.mockResolvedValue({ _avg: { rating: 4.2 }, _count: { id: 25 } });
  mock.findMany.mockImplementation(async ({ skip, take }) =>
    ids.slice(skip, skip + take).map((id) => ({ id })),
  );
  expect(PUBLIC_REVIEW_PAGE_SIZE).toBe(10);
  const seen: string[] = [];
  for (const page of [1, 2, 3]) {
    const result = await publicPlanReviews("plan", page);
    expect(result.pagination).toMatchObject({ page, pages: 3, total: 25 });
    seen.push(...result.rows.map((row) => row.id));
  }
  expect(seen).toEqual(ids);
  expect(mock.findMany.mock.calls[0][0]).toMatchObject({
    where: { status: "VISIBLE", booking: { tourId: "plan" } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: 10,
  });
  expect(mock.findMany.mock.calls.map(([args]) => args.skip)).toEqual([0, 10, 20]);
});

it("clamps an out-of-range page and renders shared numbered navigation", async () => {
  mock.aggregate.mockResolvedValue({ _avg: { rating: 4 }, _count: { id: 21 } });
  mock.findMany.mockResolvedValue([{ id: "last" }]);
  const result = await publicPlanReviews("plan", 99);
  expect(result.pagination.page).toBe(3);
  expect(mock.findMany.mock.calls[0][0].skip).toBe(20);
  const html = renderToStaticMarkup(
    <Pagination page={3} pages={3} href={(page) => `?reviewPage=${page}#traveler-reviews`} label="Páginas de reseñas" />,
  );
  expect(html).toContain('aria-label="Páginas de reseñas"');
  expect(html).toContain('aria-current="page"');
  expect(html).toContain('reviewPage=2#traveler-reviews');
  expect(html).toContain('aria-disabled="true"');
});
