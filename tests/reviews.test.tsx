import { it, expect, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import {
  reviewInput,
  canReview,
  reputationLabel,
} from "@/modules/reviews/domain";
import { ReviewSummary } from "@/components/review-summary";
import { ReviewForm } from "@/components/review-form";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
it.each([0, 6, 1.5, "5", null])("rejects invalid rating %s", (rating) =>
  expect(
    reviewInput.safeParse({
      rating,
      body: "Un plan excelente en buena compañía.",
    }).success,
  ).toBe(false),
);
it.each(["", "    ", "corto", "x".repeat(2001), "1234567890000"])(
  "rejects invalid review body",
  (body) =>
    expect(reviewInput.safeParse({ rating: 4, body }).success).toBe(false),
);
it("accepts and trims a valid opinion", () =>
  expect(
    reviewInput.parse({
      rating: 1,
      body: "  No cumplió lo prometido en el plan.  ",
    }).body,
  ).toBe("No cumplió lo prometido en el plan."));
it("exposes review action only for completed unreviewed bookings", () => {
  expect(canReview({ status: "COMPLETED", completedAt: new Date() })).toBe(
    true,
  );
  for (const status of ["PENDING_PAYMENT", "CONFIRMED", "CANCELLED", "EXPIRED"])
    expect(canReview({ status, completedAt: new Date() })).toBe(false);
  expect(canReview({ status: "COMPLETED", completedAt: null })).toBe(false);
  expect(
    canReview({ status: "COMPLETED", completedAt: new Date(), review: {} }),
  ).toBe(false);
});
it("rounds reputation consistently and never renders zero stars", () => {
  expect(reputationLabel(4.75, 12)).toBe("4,8 · 12 reseñas");
  expect(reputationLabel(5, 1, true)).toBe("5,0 · 1 reseña verificada");
  expect(renderToStaticMarkup(<ReviewSummary average={null} count={0} />)).toBe(
    "",
  );
});
it("offers labeled native star radios, textarea and no relation inputs", () => {
  const html = renderToStaticMarkup(<ReviewForm bookingId="private-booking" />);
  expect(html.match(/type="radio"/g)).toHaveLength(5);
  expect(html).toContain('aria-label="1 estrella"');
  expect(html).toContain('aria-label="5 estrellas"');
  expect(html).toContain('maxLength="2000"');
  expect(html).not.toContain('name="userId"');
});
