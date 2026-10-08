import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
const mock = vi.hoisted(() => ({
  signedInPage: vi.fn(),
  count: vi.fn(),
  plans: vi.fn(),
}));
vi.mock("server-only", () => ({}));
vi.mock("@/modules/auth/page-access", () => ({
  signedInPage: mock.signedInPage,
}));
vi.mock("@/lib/db", () => ({
  db: () => ({
    savedPlan: { count: mock.count },
    tour: { findMany: mock.plans },
  }),
}));
vi.mock("@/components/tour-card", () => ({
  TourCard: ({ tour }: { tour: { name: string } }) => (
    <article>{tour.name}</article>
  ),
}));
import Saved from "@/app/saved/page";

beforeEach(() => {
  vi.clearAllMocks();
  mock.signedInPage.mockResolvedValue({ id: "own-account" });
  mock.count.mockResolvedValue(0);
  mock.plans.mockResolvedValue([]);
});
it("shows one editorial empty state and one explore action", async () => {
  const html = renderToStaticMarkup(await Saved());
  expect(html).toContain("Tus planes guardados");
  expect(html.match(/Todavía queda ciudad\./g)).toHaveLength(1);
  expect(html).toContain(
    "Guarda los planes que te llamen la atención y encuéntralos aquí.",
  );
  expect(html.match(/href="\/#planes"/g)).toHaveLength(1);
  expect(html).toContain('class="saved-continuation"');
  expect(html).toContain("Seguir explorando planes");
});
it("distinguishes unavailable saved relations without returning their private content", async () => {
  mock.count.mockResolvedValue(2);
  const html = renderToStaticMarkup(await Saved());
  expect(html).toContain("Tus guardados siguen aquí.");
  expect(html).toContain("no están disponibles por ahora");
  expect(html).not.toContain("Todavía queda ciudad.");
  expect(mock.count).toHaveBeenCalledWith({ where: { userId: "own-account" } });
  expect(mock.plans.mock.calls[0][0].where).toEqual({
    savedBy: { some: { userId: "own-account" } },
    status: "PUBLISHED",
    moderationBlockedAt: null,
    provider: { user: { suspendedAt: null } },
  });
});
it("keeps the master grid for available plans and explains partially unavailable saves", async () => {
  mock.count.mockResolvedValue(3);
  mock.plans.mockResolvedValue([
    { id: "available", name: "Plan publicado QA" },
  ]);
  const html = renderToStaticMarkup(await Saved());
  expect(html).toContain("home-tour-grid");
  expect(html).toContain("Plan publicado QA");
  expect(html).toContain(
    "Algunos de tus planes guardados ya no están disponibles.",
  );
  expect(html).not.toContain("saved-empty");
  expect(html).not.toContain("saved-single");
  expect(html).toContain('class="saved-continuation"');
  expect(html).toContain("Seguir explorando planes");
});
it("does not read saved content before the account guard succeeds", async () => {
  mock.signedInPage.mockRejectedValue(new Error("Verifica tu correo"));
  await expect(Saved()).rejects.toThrow("Verifica tu correo");
  expect(mock.count).not.toHaveBeenCalled();
  expect(mock.plans).not.toHaveBeenCalled();
});
