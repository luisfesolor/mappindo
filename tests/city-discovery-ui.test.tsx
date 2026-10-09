import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { homeDefaults } from "@/modules/content/home";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ discover: vi.fn(), sources: vi.fn(), home: vi.fn() }));
vi.mock("@/modules/tours/discovery", () => ({
  discover: mocks.discover,
  discoverySources: mocks.sources,
  availableCities: async () => ["Bogotá", "Medellín"],
}));
vi.mock("@/modules/content/service", () => ({ readHomeContent: mocks.home }));
vi.mock("@/modules/platform/operations", () => ({ catalog: async () => ({ categories: [{ id: "coffee" }], cities: [] }) }));
vi.mock("@/modules/tours/presentation", () => ({ tourPhoto: () => "/brand/logo-email.png" }));
vi.mock("@/components/home-sponsors", () => ({ HomeSponsors: () => null }));
vi.mock("@/components/create-plan-cta", () => ({ CreatePlanCTA: () => null }));
vi.mock("@/components/tour-card", () => ({ TourCard: ({ tour }: { tour: { id: string } }) => <article data-plan={tour.id} /> }));
vi.mock("@/components/featured-plans", () => ({ FeaturedPlans: ({ plans }: { plans: { id: string }[] }) => <aside data-featured={plans.map(plan => plan.id).join(",")} /> }));

import { Discovery } from "@/components/discovery";

const city = { slug: "bogota", name: "Bogotá", summary: "18 planes publicados en Bogotá." };
const plan = { id: "bogota-plan", name: "Café del centro", city: "Bogotá", citySlug: "bogota", slug: "cafe-del-centro", provider: { displayName: "Ana" } };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.discover.mockResolvedValue({ tours: [plan], q: "", destination: "", category: "", sort: "recent", relatedOnly: false, page: 1, pages: 2, total: 18 });
  mocks.sources.mockResolvedValue({ featured: [plan], suggestions: [{ name: plan.name, categoryId: "coffee" }] });
  mocks.home.mockResolvedValue({ copy: homeDefaults, manual: [{ ...plan, id: "medellin-manual", city: "Medellín", citySlug: "medellin" }] });
});

it("keeps city forms, category navigation and clean pagination inside the destination", async () => {
  const html = renderToStaticMarkup(await Discovery({ params: {}, city }));
  expect(html).toContain("Experiencias y planes en Bogotá");
  expect(html).toContain(city.summary);
  expect(html.match(/action="\/experiences\/bogota#planes"/g)).toHaveLength(2);
  expect(html).not.toContain('name="destination"');
  expect(html).toContain('readOnly="" aria-label="Ciudad" value="Bogotá"');
  expect(html).toContain('href="/experiences/bogota?category=coffee#planes"');
  expect(html).toContain('href="/experiences/bogota?page=2#planes"');
  expect(html).not.toContain('href="/experiences/bogota?sort=recent');
  expect(html).toContain('data-featured="bogota-plan"');
  expect(html).not.toContain("medellin-manual");
});

it("preserves explicit search and sorting while changing category or page within the city", async () => {
  mocks.discover.mockResolvedValue({ tours: [plan], q: "café", destination: "", category: "coffee", sort: "price", relatedOnly: false, page: 1, pages: 2, total: 18 });
  const html = renderToStaticMarkup(await Discovery({ params: { q: "café", sort: "price", category: "coffee" }, city }));
  expect(html).toContain('href="/experiences/bogota?q=caf%C3%A9&amp;category=coffee&amp;sort=price&amp;page=2#planes"');
  expect(html).toContain('name="q" value="café"');
  expect(html).not.toContain('name="destination"');
});

it("keeps the approved general catalog copy, editable city search and manual featured selection", async () => {
  const html = renderToStaticMarkup(await Discovery({ params: {} }));
  expect(html).toContain(homeDefaults.heading);
  expect(html).toContain(homeDefaults.subtitle);
  expect(html.match(/action="\/#planes"/g)).toHaveLength(2);
  expect(html).toContain('name="destination"');
  expect(html).toContain('data-featured="medellin-manual"');
});
