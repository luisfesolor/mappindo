import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  record: vi.fn(),
  slots: vi.fn(),
  count: vi.fn(),
  upsert: vi.fn(),
  remove: vi.fn(),
  insert: vi.fn(),
  audit: vi.fn(),
  transaction: vi.fn(),
  search: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ admin: m.admin }));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/db", () => ({
  db: () => ({
    homeContent: { findUnique: m.record },
    homeFeaturedPlan: { findMany: m.slots },
    tour: { findMany: m.search },
    $transaction: m.transaction,
  }),
}));
import { DomainError } from "@/lib/errors";
import {
  homeDefaults,
  homeMutationInput,
  selectHomeFeatured,
} from "@/modules/content/home";
import {
  eligibleFeatured,
  readHomeContent,
  saveHomeContent,
} from "@/modules/content/service";
import { GET, POST } from "@/app/api/admin/content/route";
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.admin.mockResolvedValue({ id: "admin" });
  m.record.mockResolvedValue(null);
  m.slots.mockResolvedValue([]);
  m.count.mockResolvedValue(2);
  m.search.mockResolvedValue([]);
  m.transaction.mockImplementation(async (fn) =>
    fn({
      homeContent: { upsert: m.upsert },
      homeFeaturedPlan: { deleteMany: m.remove, createMany: m.insert },
      tour: { count: m.count },
      adminAction: { create: m.audit },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
const request = (body: unknown, origin = "http://localhost:3000") =>
  new Request("http://localhost:3000/api/admin/content", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
it("returns current copy defaults with no persisted record", async () => {
  expect(await readHomeContent()).toEqual({ copy: homeDefaults, manual: [] });
});
it("reads manual plans in slot order and filters publication and suspension at the database", async () => {
  m.slots.mockResolvedValue([
    { tour: { id: "second" } },
    { tour: { id: "first" } },
  ]);
  const home = await readHomeContent();
  expect(home.manual).toEqual([{ id: "second" }, { id: "first" }]);
  expect(m.slots.mock.calls[0][0].where.tour).toEqual({
    status: "PUBLISHED", moderationBlockedAt: null,
    provider: { user: { suspendedAt: null } },
  });
  expect(m.slots).toHaveBeenCalledWith(
    expect.objectContaining({
      where: { tour: eligibleFeatured },
      orderBy: { position: "asc" },
      take: 3,
    }),
  );
});
it("uses manual selection without filling holes and falls back only when none remain valid", () => {
  expect(selectHomeFeatured(["b"], ["a", "c", "d"])).toEqual(["b"]);
  expect(selectHomeFeatured(["b", "a"], ["c"])).toEqual(["b", "a"]);
  expect(selectHomeFeatured([], ["a", "b", "c", "d"])).toEqual(["a", "b", "c"]);
  expect(selectHomeFeatured([], [])).toEqual([]);
});
it("persists copy and audit together, then invalidates Home and Admin", async () => {
  const copy = { ...homeDefaults, heading: "Tu próxima ciudad" };
  expect((await POST(request({ kind: "copy", copy }))).status).toBe(200);
  expect(m.upsert).toHaveBeenCalledWith({
    where: { id: "home" },
    create: { id: "home", ...copy },
    update: copy,
  });
  expect(m.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({
      actorId: "admin",
      action: "HOME_CONTENT_UPDATED",
      targetId: "home",
    }),
  });
  expect(m.revalidate.mock.calls).toEqual([["/"], ["/admin"]]);
  expect(m.remove).not.toHaveBeenCalled();
});
it("saves real references in explicit order and audits that order", async () => {
  await saveHomeContent({ kind: "featured", ids: ["b", "a"] });
  expect(m.count).toHaveBeenCalledWith({
    where: { ...eligibleFeatured, id: { in: ["b", "a"] } },
  });
  expect(m.insert).toHaveBeenCalledWith({
    data: [
      { tourId: "b", position: 1 },
      { tourId: "a", position: 2 },
    ],
  });
  expect(m.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({
      action: "HOME_FEATURED_UPDATED",
      note: JSON.stringify({ orderedPlanIds: ["b", "a"] }),
    }),
  });
  expect(m.transaction).toHaveBeenCalledWith(expect.any(Function), {
    isolationLevel: "Serializable",
  });
});
it("can remove the selection entirely", async () => {
  m.count.mockResolvedValue(0);
  await saveHomeContent({ kind: "featured", ids: [] });
  expect(m.remove).toHaveBeenCalledOnce();
  expect(m.insert).not.toHaveBeenCalled();
});
it.each([{ ids: ["a", "a"] }, { ids: ["a", "b", "c", "d"] }, { ids: [""] }])(
  "rejects invalid slots $ids before writes",
  async ({ ids }) => {
    expect((await POST(request({ kind: "featured", ids }))).status).toBe(422);
    expect(m.transaction).not.toHaveBeenCalled();
  },
);
it.each([
  "https://evil.test",
  "//evil.test",
  "/\\evil.test",
  "/%2f%2fevil.test",
  "javascript:alert(1)",
  "/admin",
  "#other",
])("rejects non-allowlisted CTA %s", (ctaHref) => {
  expect(
    homeMutationInput.safeParse({
      kind: "copy",
      copy: { ...homeDefaults, ctaHref },
    }).success,
  ).toBe(false);
});
it("rejects oversized or blank copy and unknown fields", () => {
  for (const copy of [
    { ...homeDefaults, heading: " " },
    { ...homeDefaults, subtitle: "a".repeat(241) },
    { ...homeDefaults, arbitrary: true },
  ])
    expect(homeMutationInput.safeParse({ kind: "copy", copy }).success).toBe(
      false,
    );
});
it("rejects missing, suspended or unpublished selections before deleting existing slots", async () => {
  m.count.mockResolvedValue(1);
  expect(
    (await POST(request({ kind: "featured", ids: ["good", "unavailable"] })))
      .status,
  ).toBe(409);
  expect(m.remove).not.toHaveBeenCalled();
  expect(m.audit).not.toHaveBeenCalled();
});
it.each([401, 403])(
  "requires ADMIN on reads and writes (%s)",
  async (status) => {
    m.admin.mockRejectedValue(new DomainError("Acceso denegado", status));
    expect(
      (await POST(request({ kind: "copy", copy: homeDefaults }))).status,
    ).toBe(status);
    expect(
      (await GET(new Request("http://localhost:3000/api/admin/content")))
        .status,
    ).toBe(status);
    expect(m.transaction).not.toHaveBeenCalled();
    expect(m.search).not.toHaveBeenCalled();
  },
);
it("rejects foreign origins and never revalidates a failed save", async () => {
  expect(
    (
      await POST(
        request({ kind: "copy", copy: homeDefaults }, "https://evil.test"),
      )
    ).status,
  ).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
  expect(m.revalidate).not.toHaveBeenCalled();
});
it("returns actionable conflict feedback for concurrent writes", async () => {
  m.transaction.mockRejectedValue({ code: "P2034" });
  expect(
    (await POST(request({ kind: "copy", copy: homeDefaults }))).status,
  ).toBe(409);
  expect(m.revalidate).not.toHaveBeenCalled();
});
it("returns only eligible search candidates and caps the query length", async () => {
  expect(
    (
      await GET(
        new Request(
          "http://localhost:3000/api/admin/content?q=" + "x".repeat(150),
        ),
      )
    ).status,
  ).toBe(200);
  expect(m.search).toHaveBeenCalledWith(
    expect.objectContaining({
      where: expect.objectContaining(eligibleFeatured),
      take: 20,
    }),
  );
  expect(m.search.mock.calls[0][0].where.OR[0].name.contains).toHaveLength(100);
});
it("saves and hides the creator invitation while limiting its destination",async()=>{
 const copy={...homeDefaults,creatorHeading:"Comparte tu ciudad",creatorVisible:false};
 await saveHomeContent({kind:"copy",copy});
 expect(m.upsert).toHaveBeenCalledWith({where:{id:"home"},create:{id:"home",...copy},update:copy});
 expect(homeMutationInput.safeParse({kind:"copy",copy:{...copy,creatorHref:"https://outside.test"}}).success).toBe(false);
 expect(homeDefaults.creatorHref).toBe("/provider/experiences/new");
});
