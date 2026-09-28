import "dotenv/config";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ admin: vi.fn(), actor: vi.fn(), db: vi.fn() }));
vi.mock("@/modules/auth/authorization", () => ({ admin: mocks.admin, actor: mocks.actor }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
import { assertTourCatalogChoice, catalog, changeCatalog, readOperationalSettings, saveOperationalSettings } from "@/modules/platform/operations";
import { POST as saveProvider } from "@/app/api/provider/route";

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")("admin operations on isolated PostgreSQL", () => {
  let client: PrismaClient;
  const prefix = `admin-operations-${crypto.randomUUID()}`;
  const adminId = `${prefix}-admin`;
  const hostId = `${prefix}-host`;
  const guideId = `${prefix}-guide`;
  let originalSettings: Awaited<ReturnType<typeof readOperationalSettings>>;
  let originalCategories: { id: string; active: boolean; sortOrder: number }[];
  let originalCities: { id: string; active: boolean; sortOrder: number }[];
  const allOn = {
    registrationsEnabled: true, providerPublishingEnabled: true, bookingsEnabled: true,
    localHostOnboardingEnabled: true, professionalGuideOnboardingEnabled: true,
  };
  const save = async (next: typeof allOn) => saveOperationalSettings({ expected: await readOperationalSettings(), next });
  beforeAll(async () => {
    expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/^\/mappindo_e1b_test_[a-f0-9]{12}$/);
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
    mocks.db.mockReturnValue(client);
    await client.user.createMany({ data: [
      { id: adminId, name: "Operations admin", email: `${adminId}@example.test`, emailVerified: true },
      { id: hostId, name: "Operations host", email: `${hostId}@example.test`, emailVerified: true },
      { id: guideId, name: "Operations guide", email: `${guideId}@example.test`, emailVerified: true },
    ] });
    await client.userRole.create({ data: { userId: adminId, role: "ADMIN" } });
    mocks.admin.mockResolvedValue({ id: adminId });
    originalSettings = await readOperationalSettings();
    const existing = await catalog();
    originalCategories = existing.categories.map(({ id, active, sortOrder }) => ({ id, active, sortOrder }));
    originalCities = existing.cities.map(({ id, active, sortOrder }) => ({ id, active, sortOrder }));
  });
  afterEach(async () => {
    mocks.admin.mockResolvedValue({ id: adminId });
    vi.unstubAllEnvs();
    await client.platformSettings.update({ where: { id: "platform" }, data: {
      registrationsEnabled: originalSettings.registrationsEnabled,
      providerPublishingEnabled: originalSettings.providerPublishingEnabled,
      bookingsEnabled: originalSettings.bookingsEnabled,
      localHostOnboardingEnabled: originalSettings.localHostOnboardingEnabled,
      professionalGuideOnboardingEnabled: originalSettings.professionalGuideOnboardingEnabled,
    } });
    for (const item of originalCategories) await client.tourCategory.update({ where: { id: item.id }, data: { active: item.active, sortOrder: item.sortOrder } });
    for (const item of originalCities) await client.operatingCity.update({ where: { id: item.id }, data: { active: item.active, sortOrder: item.sortOrder } });
  });
  afterAll(async () => {
    if (!client) return;
    await client.adminAction.deleteMany({ where: { actorId: adminId } });
    await client.providerVerification.deleteMany({ where: { provider: { userId: { in: [hostId, guideId] } } } });
    await client.providerProfile.deleteMany({ where: { userId: { in: [hostId, guideId] } } });
    await client.user.deleteMany({ where: { id: { in: [adminId, hostId, guideId] } } });
    await client.$disconnect();
  });
  it("starts enabled and audits only changed operation values", async () => {
    expect(await readOperationalSettings()).toMatchObject(allOn);
    const count = await client.adminAction.count({ where: { actorId: adminId } });
    await save(allOn);
    expect(await client.adminAction.count({ where: { actorId: adminId } })).toBe(count);
    await save({ ...allOn, registrationsEnabled: false, bookingsEnabled: false });
    const action = await client.adminAction.findFirstOrThrow({ where: { actorId: adminId, action: "PLATFORM_OPERATION_UPDATED" }, orderBy: { createdAt: "desc" } });
    expect(action.targetId).toBe("platform");
    expect(action.note).toContain("registrationsEnabled: true → false");
    expect(action.note).toContain("bookingsEnabled: true → false");
    expect(action.note).not.toContain("onlinePaymentsEnabled");
  });
  it("requires admin and records provider onboarding changes separately", async () => {
    mocks.admin.mockRejectedValueOnce(new Error("forbidden"));
    await expect(save(allOn)).rejects.toThrow("forbidden");
    await save({ ...allOn, localHostOnboardingEnabled: false });
    const actions = await client.adminAction.findMany({ where: { actorId: adminId, action: "PROVIDER_ONBOARDING_UPDATED" } });
    expect(actions.at(-1)?.note).toBe("localHostOnboardingEnabled: true → false");
  });
  it("rejects a stale admin form instead of overwriting a concurrent change", async () => {
    const stale = await readOperationalSettings();
    await save({ ...allOn, bookingsEnabled: false });
    await expect(saveOperationalSettings({ expected: stale, next: { ...allOn, registrationsEnabled: false } }))
      .rejects.toMatchObject({ status: 409 });
    expect((await readOperationalSettings()).bookingsEnabled).toBe(false);
  });
  it("blocks manipulated new provider types while allowing an existing profile edit", async () => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    const request = (type: "LOCAL_HOST" | "PROFESSIONAL_GUIDE") => new Request("http://localhost:3000/api/provider", {
      method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ displayName: "Operador sintético", city: "Bogotá", bio: "", type, languages: ["es"] }),
    });
    mocks.actor.mockResolvedValue({ id: hostId });
    await save({ ...allOn, localHostOnboardingEnabled: false });
    expect((await saveProvider(request("LOCAL_HOST"))).status).toBe(503);
    expect(await client.providerProfile.count({ where: { userId: hostId } })).toBe(0);
    await save({ ...allOn, professionalGuideOnboardingEnabled: false });
    mocks.actor.mockResolvedValue({ id: guideId });
    expect((await saveProvider(request("PROFESSIONAL_GUIDE"))).status).toBe(503);
    await save(allOn);
    mocks.actor.mockResolvedValue({ id: hostId });
    expect((await saveProvider(request("LOCAL_HOST"))).status).toBe(200);
    await save({ ...allOn, localHostOnboardingEnabled: false });
    expect((await saveProvider(request("LOCAL_HOST"))).status).toBe(200);
  });
  it("allows only active category/city choices, retaining an existing inactive choice", async () => {
    const choice = { categoryId: "culture", city: "Bogotá" };
    await expect(client.$transaction((tx) => assertTourCatalogChoice(tx, choice))).resolves.toBeUndefined();
    await changeCatalog({ kind: "category", id: "culture", action: "toggle" });
    await changeCatalog({ kind: "city", id: "bogota", action: "toggle" });
    await expect(client.$transaction((tx) => assertTourCatalogChoice(tx, choice))).rejects.toThrow(/categoría/);
    await expect(client.$transaction((tx) => assertTourCatalogChoice(tx, choice, choice))).resolves.toBeUndefined();
    await expect(client.$transaction((tx) => assertTourCatalogChoice(tx, choice, { categoryId: "food", city: "Medellín" }))).rejects.toThrow(/categoría/);
    await changeCatalog({ kind: "category", id: "culture", action: "toggle" });
    await expect(client.$transaction((tx) => assertTourCatalogChoice(tx, choice))).rejects.toThrow(/ciudad/);
  });
  it("audits state and order for categories and cities", async () => {
    await changeCatalog({ kind: "category", id: "culture", action: "toggle" });
    await changeCatalog({ kind: "category", id: "food", action: "up" });
    await changeCatalog({ kind: "city", id: "bogota", action: "toggle" });
    await changeCatalog({ kind: "city", id: "medellin", action: "up" });
    const actions = await client.adminAction.findMany({ where: { actorId: adminId, action: { in: ["CATEGORY_STATE_UPDATED", "CATEGORY_ORDER_UPDATED", "CITY_STATE_UPDATED", "CITY_ORDER_UPDATED"] } }, orderBy: { createdAt: "desc" }, take: 4 });
    expect(new Set(actions.map((item) => item.action))).toEqual(new Set(["CATEGORY_STATE_UPDATED", "CATEGORY_ORDER_UPDATED", "CITY_STATE_UPDATED", "CITY_ORDER_UPDATED"]));
    expect((await catalog()).categories[0].id).toBe("food");
    expect((await catalog()).cities[0].id).toBe("medellin");
  });
});
