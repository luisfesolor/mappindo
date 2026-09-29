import { Prisma } from "@/generated/prisma/client";
import { beforeEach, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { NextRequest } from "next/server";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
const mocks = vi.hoisted(() => ({
  profiles: vi.fn(),
  tours: vi.fn(),
  aggregate: vi.fn(),
  limit: vi.fn(),
}));
vi.mock("@/lib/db", () => ({
  db: () => ({
    providerProfile: { findMany: mocks.profiles },
    tour: { findMany: mocks.tours },
    $queryRaw: mocks.aggregate,
  }),
}));
vi.mock("@/lib/rate-limit", () => ({ limitPublicRequest: mocks.limit }));
vi.mock("@/modules/storage/s3", () => ({
  publicImage: (key: string) => `https://media.example.test/${key}`,
}));
import { discover } from "@/modules/tours/discovery";
import {
  rankPlans,
  planReputationScore,
  type SearchPlan,
} from "@/modules/tours/search";
import { hostSuggestions } from "@/modules/providers/catalog";
import { GET } from "@/app/api/hosts/suggestions/route";
import { mailTemplate } from "@/lib/mail-template";
import { HostSearchInput } from "@/components/host-search-input";
import { MeetingPlaceSearch } from "@/components/meeting-place-search";
const plan = (
  id: string,
  days: number,
  average?: number,
  count = 0,
): SearchPlan => ({
  id,
  name: "Café del barrio",
  description: "",
  area: "",
  city: "Bogotá",
  categoryId: "coffee",
  priceCop: 100,
  publishedAt: new Date(2026, 0, days),
  reputation:
    average === undefined ? undefined : { average, count, globalAverage: 4 },
});
beforeEach(() => { vi.resetAllMocks(); mocks.profiles.mockResolvedValue([]); });
const sqlCall = (index: number) => { const [strings, ...values] = mocks.aggregate.mock.calls[index]; return Prisma.sql(strings, ...values); };
it("uses only sufficient visible reputation with Bayesian shrinkage", () => {
  const single = plan("single", 10, 5, 1),
    established = plan("established", 1, 4.8, 30);
  expect(planReputationScore(single)).toBe(0);
  expect(planReputationScore(established)).toBeCloseTo((30 * 4.8 + 12) / 33);
  expect(rankPlans([single, established], "", "rated")[0].plan.id).toBe(
    "established",
  );
});
it("falls back to recent for absent or insufficient reviews and keeps stable ties", () => {
  const older = plan("z", 1, 5, 2),
    newer = plan("a", 2),
    tie = plan("b", 2);
  expect(
    rankPlans([older, tie, newer], "", "rated").map((m) => m.plan.id),
  ).toEqual(["a", "b", "z"]);
});
it("respects search when sorting by reputation", () => {
  expect(rankPlans([plan("a", 1, 5, 30)], "cerveza", "rated")).toEqual([]);
});
it("ranks before limiting results, using VISIBLE aggregates and no per-plan queries", async () => {
  const batch = Array.from({ length: 300 }, (_, i) => plan(`first-${i}`, 20));
  const best = plan("best", 1);
  mocks.aggregate.mockResolvedValue([
    { id: "best", average: 4.8, count: 30, globalAverage: 4 },
  ]);
  mocks.tours
    .mockResolvedValueOnce(batch)
    .mockResolvedValueOnce([best])
    .mockResolvedValueOnce([best]);
  const result = await discover({ sort: "rated" });
  expect(result.tours[0].id).toBe("best");
  expect(mocks.aggregate.mock.calls[0][0].join(" ")).toContain(
    "r.status = 'VISIBLE'",
  );
  expect(mocks.aggregate).toHaveBeenCalledTimes(1);
  expect(mocks.tours.mock.calls[2][0].where.id.in[0]).toBe("best");
});
it("suggests only public hosts with a bounded Unicode-normalized query", async () => {
  mocks.aggregate.mockResolvedValue([
    {
      id: "ana",
      displayName: "Ana Torres",
      avatarPresetId: "avatar_02",
      avatarMode: "PRESET",
      photoKey: null,
      image: null,
    },
  ]);
  mocks.profiles.mockResolvedValue([{ id: "ana", displayName: "Ana Torres", user: { avatarPresetId: "avatar_02", avatarMode: "PRESET", photoKey: null, image: null } }]);
  expect(await hostSuggestions("  ANA ")).toEqual([
    {
      id: "ana",
      displayName: "Ana Torres",
      avatarSrc: "/avatars/avatar_02_bucket_hat_woman.png",
      avatarPresetId: "avatar_02",
    },
  ]);
  const query = sqlCall(0);
  expect(query.sql).toContain('u."suspendedAt" IS NULL');
  expect(query.sql).toContain("WHERE status = 'PUBLISHED'");
  expect(mocks.profiles.mock.calls[0][0].where.id.in.length).toBeLessThanOrEqual(8);
  expect(query.sql).toContain("normalize(");
  expect(query.sql).not.toContain("u.email");
  expect(query.values).toContain("ANA");
  expect(mocks.profiles.mock.calls[0][0].where).toMatchObject({ user: { suspendedAt: null }, tours: { some: { status: "PUBLISHED" } } });
});
it("skips short suggestions, bounds input and safely binds punctuation", async () => {
  expect(await hostSuggestions(" a ")).toEqual([]);
  expect(mocks.aggregate).not.toHaveBeenCalled();
  mocks.aggregate.mockResolvedValue([]);
  const response = await GET(
    new NextRequest(
      "http://localhost:3000/api/hosts/suggestions?q=" + "a".repeat(200),
    ),
  );
  expect(await response.json()).toEqual([]);
  expect(sqlCall(0).values).toContain("a".repeat(80));
  expect(mocks.limit).toHaveBeenCalledWith(expect.any(NextRequest), "host-suggestions", 30, 120);
  await hostSuggestions("O'Neil_%");
  expect(sqlCall(1).values).toContain("O'Neil_%");
  expect(sqlCall(1).sql).not.toContain("O'Neil_%");
});
it("renders accessible host autocomplete and confirmed meeting selection", () => {
  expect(
    renderToStaticMarkup(<HostSearchInput initialQuery="Ana" />),
  ).toContain('aria-autocomplete="list"');
  const markup = renderToStaticMarkup(
    <MeetingPlaceSearch
      city="Bogotá"
      confirmed="Plaza de Bolívar"
      disabled={false}
      onSelect={() => {}}
    />,
  );
  expect(markup).toContain("Plaza de Bolívar");
  expect(markup).toContain("Ubicación fijada en el mapa");
  expect(markup).toContain("Guarda el plan para conservarla");
});
it("escapes mail content and CTA attributes, with inline logo and text hierarchy", () => {
  const html = mailTemplate(
    { type: "booking-confirmed-traveler", subject: "<script>bad</script>", title: "<script>bad</script>", text: '<img onerror="bad">\nReserva confirmada', action: { label: "Ver reserva", url: 'https://mappindo.test/bookings/1?x="bad"' } },
    "https://mappindo.test",
  );
  expect(html).not.toContain("<script>");
  expect(html).toContain("&lt;img");
  expect(html).toContain("&quot;bad&quot;");
  expect(html).toContain("cid:mappindo-logo");
  expect(html).toContain("Ver reserva");
  expect(html).toContain('lang="es"');
});
it("does not render unsafe CTA protocols", () => {
  expect(
    mailTemplate({ type: "verification", subject: "Hola", title: "Hola", text: "Mensaje", action: { label: "Unsafe", url: "javascript:alert(1)" } }, "https://mappindo.test"),
  ).not.toContain("javascript:");
});

it("projects a custom avatar without returning storage keys or private user fields", async () => {
  mocks.aggregate.mockResolvedValue([
    {
      id: "host",
      displayName: "Host",

      avatarPresetId: "avatar_01",
      avatarMode: "CUSTOM",
      photoKey: "public/photo.webp",
      image: null,
    },
  ]);
  mocks.profiles.mockResolvedValue([{ id: "host", displayName: "Host", user: { avatarPresetId: "avatar_01", avatarMode: "CUSTOM", photoKey: "public/photo.webp", image: null } }]);
  expect(await hostSuggestions("host")).toEqual([
    {
      id: "host",
      displayName: "Host",
      avatarSrc: "https://media.example.test/public/photo.webp",
      avatarPresetId: "avatar_01",
    },
  ]);
  expect(mocks.aggregate).toHaveBeenCalledTimes(1);
});

it("offers an accessible non-submit clear action only when a host name is present", () => {
  const populated = renderToStaticMarkup(
    <HostSearchInput initialQuery="Martín" />,
  );
  expect(populated).toContain(
    'aria-label="Limpiar nombre de guía o anfitrión"',
  );
  expect(populated).toContain('type="button"');
  expect(populated).toContain("lucide-x");
  expect(populated).toContain('value="Martín"');
  expect(
    renderToStaticMarkup(<HostSearchInput initialQuery="" />),
  ).not.toContain("Limpiar nombre");
});
