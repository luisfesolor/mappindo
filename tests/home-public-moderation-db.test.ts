import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";

const fixture = vi.hoisted(() => ({ db: null as PrismaClient | null, actorId: "" }));
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: () => fixture.db! }));
vi.mock("@/modules/auth/authorization", () => ({ admin: async () => ({ id: fixture.actorId }) }));
import { readAdminHome, readHomeContent, saveHomeContent, searchFeaturedPlans } from "@/modules/content/service";

describe.skipIf(process.env.MAPPINDO_CATALOG_DB_TEST !== "1")("home public moderation on isolated PostgreSQL", () => {
  const id = `home-seo-${crypto.randomUUID()}`;
  let published: string;
  let blocked: string;
  let draft: string;
  beforeAll(async () => {
    const url = new URL(process.env.DATABASE_URL!);
    expect(["localhost", "127.0.0.1"]).toContain(url.hostname);
    expect(url.pathname).toMatch(/^\/mappindo_e1b_test_[a-z0-9_]+$/);
    fixture.db = new PrismaClient({ adapter: new PrismaPg({ connectionString: url.toString(), max: 2 }) });
    fixture.actorId = id;
    await fixture.db.user.create({ data: { id, name: "Public moderation fixture", email: `${id}@example.test` } });
    const providerId = (await fixture.db.providerProfile.create({ data: {
      userId: id, displayName: "Fixture host", city: "Bogotá", bio: "", type: "LOCAL_HOST", languages: ["es"],
    } })).id;
    await fixture.db.tourCategory.create({ data: { id, name: "SEO fixture" } });
    const base = { providerId, categoryId: id, city: "Bogotá", citySlug: "bogota", name: id,
      description: "Synthetic database test", durationMinutes: 60, priceCop: 20000,
      minGuests: 1, maxGuests: 4, languages: ["es"], includes: "", excludes: "", recommendations: "", cancellationPolicy: "" };
    published = (await fixture.db.tour.create({ data: { ...base, slug: `${id}-public`, status: "PUBLISHED" } })).id;
    blocked = (await fixture.db.tour.create({ data: { ...base, slug: `${id}-blocked`, status: "PUBLISHED", moderationBlockedAt: new Date() } })).id;
    draft = (await fixture.db.tour.create({ data: { ...base, slug: `${id}-draft`, status: "DRAFT" } })).id;
  });
  afterAll(async () => { await fixture.db?.$disconnect(); });

  it("persists a valid first slot using the migrated 1..3 constraint", async () => {
    await saveHomeContent({ kind: "featured", ids: [published] });
    expect(await fixture.db!.homeFeaturedPlan.findMany({ select: { position: true, tourId: true } })).toEqual([{ position: 1, tourId: published }]);
    expect((await readHomeContent()).manual.map(t => t.id)).toEqual([published]);
  });

  it("excludes already selected moderated, draft and suspended plans and rejects re-selection", async () => {
    await fixture.db!.homeFeaturedPlan.createMany({ data: [{ position: 2, tourId: blocked }, { position: 3, tourId: draft }] });
    expect((await readHomeContent()).manual.map(t => t.id)).toEqual([published]);
    const selected = (await readAdminHome()).selected;
    expect(selected.find(t => t.id === blocked)?.eligible).toBe(false);
    expect(selected.find(t => t.id === draft)?.eligible).toBe(false);
    expect((await searchFeaturedPlans(id)).map(t => t.id)).toEqual([published]);
    await expect(saveHomeContent({ kind: "featured", ids: [blocked] })).rejects.toMatchObject({ status: 409 });
    await expect(saveHomeContent({ kind: "featured", ids: [draft] })).rejects.toMatchObject({ status: 409 });
    await fixture.db!.user.update({ where: { id }, data: { suspendedAt: new Date() } });
    expect((await readHomeContent()).manual.map(t => t.id)).not.toContain(published);
    await expect(saveHomeContent({ kind: "featured", ids: [published] })).rejects.toMatchObject({ status: 409 });
    expect(await fixture.db!.homeFeaturedPlan.count()).toBe(3);
  });
});
