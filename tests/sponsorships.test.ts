import { beforeEach, afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const m = vi.hoisted(() => ({
  admin: vi.fn(),
  transaction: vi.fn(),
  lock: vi.fn(),
  sponsor: vi.fn(),
  asset: vi.fn(),
  assets: vi.fn(),
  campaign: vi.fn(),
  conflict: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  insert: vi.fn(),
  tourRemove: vi.fn(),
  tourInsert: vi.fn(),
  count: vi.fn(),
  audit: vi.fn(),
  list: vi.fn(),
  revalidate: vi.fn(),
}));
vi.mock("@/modules/auth/authorization", () => ({ admin: m.admin }));
vi.mock("@/modules/storage/s3", () => ({
  publicImage: (key: string) => `https://assets.test/${key}`,
}));
vi.mock("next/cache", () => ({ revalidatePath: m.revalidate }));
vi.mock("@/lib/db", () => ({
  db: () => ({
    $transaction: m.transaction,
    sponsorshipCampaign: { findMany: m.list },
  }),
}));
import { DomainError } from "@/lib/errors";
import {
  saveSponsorship,
  liveSponsorships,
} from "@/modules/sponsorships/service";
import {
  campaignInput,
  httpsUrl,
  validCreativeSize,
  isCampaignLive,
  periodsOverlap,
} from "@/modules/sponsorships/schema";
import { POST } from "@/app/api/admin/sponsorships/route";
const input = {
  kind: "campaign",
  internalName: "Campaña de prueba",
  sponsorId: "brand",
  status: "ACTIVE",
  startsAt: "2099-01-01T00:00:00.000Z",
  endsAt: "2099-02-01T00:00:00.000Z",
  clickUrl: "https://brand.test/",
  notes: "",
  creatives: [
    {
      placement: "HOME_RAIL_LEFT",
      assetId: "image",
      altText: "Marca de prueba",
    },
  ],
  tourIds: ["plan"],
};
beforeEach(() => {
  vi.resetAllMocks();
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  m.admin.mockResolvedValue({ id: "admin" });
  m.sponsor.mockResolvedValue({ id: "brand", isActive: true });
  m.asset.mockResolvedValue({ id: "logo", purpose: "LOGO" });
  m.assets.mockResolvedValue([{ id: "image", purpose: "HOME_RAIL_LEFT" }]);
  m.campaign.mockResolvedValue({ id: "campaign" });
  m.conflict.mockResolvedValue(null);
  m.count.mockResolvedValue(1);
  m.create.mockResolvedValue({ id: "campaign" });
  m.update.mockResolvedValue({ id: "campaign" });
  m.list.mockResolvedValue([]);
  m.transaction.mockImplementation(async (fn) =>
    fn({
      $queryRaw: m.lock,
      sponsor: { findUnique: m.sponsor, create: m.create, update: m.update },
      sponsorshipAsset: { findUnique: m.asset, findMany: m.assets },
      sponsorshipCampaign: {
        findUnique: m.campaign,
        findFirst: m.conflict,
        create: m.create,
        update: m.update,
      },
      sponsorshipCreative: { deleteMany: m.remove, createMany: m.insert },
      campaignTour: { deleteMany: m.tourRemove, createMany: m.tourInsert },
      tour: { count: m.count },
      adminAction: { create: m.audit },
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());
it.each([401, 403])(
  "rejects non-admin mutations (%s) before accessing data",
  async (status) => {
    m.admin.mockRejectedValue(new DomainError("No autorizado", status));
    await expect(saveSponsorship(input)).rejects.toMatchObject({ status });
    expect(m.transaction).not.toHaveBeenCalled();
  },
);
it("creates real placements and plan links, audited in the same transaction", async () => {
  expect(await saveSponsorship(input)).toEqual({ id: "campaign" });
  expect(m.lock).toHaveBeenCalledOnce();
  expect(m.insert).toHaveBeenCalledWith({
    data: [{ ...input.creatives[0], campaignId: "campaign" }],
  });
  expect(m.tourInsert).toHaveBeenCalledWith({
    data: [{ campaignId: "campaign", tourId: "plan" }],
  });
  expect(m.audit).toHaveBeenCalledWith({
    data: {
      actorId: "admin",
      action: "SPONSORSHIP_CREATED",
      targetId: "campaign",
      note: input.internalName,
    },
  });
});
it("rejects overlapping reserved placements before writing", async () => {
  m.conflict.mockResolvedValue({ id: "other" });
  await expect(saveSponsorship(input)).rejects.toMatchObject({ status: 409 });
  expect(m.create).not.toHaveBeenCalled();
  expect(m.remove).not.toHaveBeenCalled();
  expect(m.conflict).toHaveBeenCalledWith({
    where: expect.objectContaining({
      status: { in: ["ACTIVE", "SCHEDULED"] },
      startsAt: { lt: new Date(input.endsAt) },
      endsAt: { gt: new Date(input.startsAt) },
      creatives: { some: { placement: { in: ["HOME_RAIL_LEFT"] } } },
    }),
  });
});
it("drafts do not reserve placements", async () => {
  await saveSponsorship({ ...input, status: "DRAFT" });
  expect(m.conflict).not.toHaveBeenCalled();
});
it("editing excludes itself and only replaces its own links", async () => {
  await saveSponsorship({ ...input, id: "campaign" });
  expect(m.conflict).toHaveBeenCalledWith({
    where: expect.objectContaining({ id: { not: "campaign" } }),
  });
  expect(m.remove).toHaveBeenCalledWith({ where: { campaignId: "campaign" } });
  expect(m.tourRemove).toHaveBeenCalledWith({
    where: { campaignId: "campaign" },
  });
});
it.each(["PAUSED", "ENDED"])(
  "audits %s and preserves creatives",
  async (status) => {
    await saveSponsorship({ kind: "state", id: "campaign", status });
    expect(m.update).toHaveBeenCalledWith({
      where: { id: "campaign" },
      data: { status },
    });
    expect(m.audit).toHaveBeenCalledWith({
      data: expect.objectContaining({ action: `SPONSORSHIP_${status}` }),
    });
    expect(m.remove).not.toHaveBeenCalled();
  },
);
it("rejects missing campaigns, inactive sponsors, wrong-purpose assets and unavailable plans", async () => {
  m.campaign.mockResolvedValue(null);
  await expect(
    saveSponsorship({ ...input, id: "missing" }),
  ).rejects.toMatchObject({ status: 404 });
  m.sponsor.mockResolvedValue({ isActive: false });
  await expect(saveSponsorship(input)).rejects.toThrow("Activa la marca");
  m.sponsor.mockResolvedValue({ isActive: true });
  m.assets.mockResolvedValue([{ id: "image", purpose: "LOGO" }]);
  await expect(saveSponsorship(input)).rejects.toThrow("creativo válido");
  m.assets.mockResolvedValue([{ id: "image", purpose: "HOME_RAIL_LEFT" }]);
  m.count.mockResolvedValue(0);
  await expect(saveSponsorship(input)).rejects.toMatchObject({ status: 409 });
  expect(m.create).not.toHaveBeenCalled();
});
it("only accepts managed logos for sponsor creation", async () => {
  const sponsor = {
    kind: "sponsor",
    name: "Marca",
    logoAssetId: "logo",
    altText: "Logo",
    websiteUrl: "https://brand.test",
    isActive: true,
  };
  await saveSponsorship(sponsor);
  expect(m.audit).toHaveBeenCalledWith({
    data: expect.objectContaining({ action: "SPONSOR_CREATED", note: "Marca" }),
  });
  m.asset.mockResolvedValue(null);
  await expect(saveSponsorship(sponsor)).rejects.toThrow("logo subido");
});
it("public query has no campaign fallback and filters state, sponsor and dates", async () => {
  const now = new Date("2099-01-15");
  expect(await liveSponsorships(now)).toEqual([]);
  expect(m.list).toHaveBeenCalledWith(
    expect.objectContaining({
      where: {
        status: { in: ["ACTIVE", "SCHEDULED"] },
        startsAt: { lte: now },
        endsAt: { gt: now },
        sponsor: { isActive: true },
      },
    }),
  );
});
it("live windows include start and exclude end, inactive and paused", () => {
  const c = {
    status: "SCHEDULED",
    startsAt: new Date(input.startsAt),
    endsAt: new Date(input.endsAt),
    sponsor: { isActive: true },
  };
  expect(isCampaignLive(c, c.startsAt)).toBe(true);
  expect(isCampaignLive(c, c.endsAt)).toBe(false);
  expect(isCampaignLive({ ...c, status: "PAUSED" }, c.startsAt)).toBe(false);
  expect(
    isCampaignLive({ ...c, sponsor: { isActive: false } }, c.startsAt),
  ).toBe(false);
  expect(isCampaignLive(c, new Date("2098-12-01"))).toBe(false);
  expect(
    periodsOverlap(c, { startsAt: c.endsAt, endsAt: new Date("2099-03-01") }),
  ).toBe(false);
  expect(periodsOverlap(c, c)).toBe(true);
});
it("validates dates, unique placements, destinations and alt text", () => {
  expect(campaignInput.safeParse(input).success).toBe(true);
  for (const bad of [
    { ...input, endsAt: input.startsAt },
    { ...input, creatives: [...input.creatives, ...input.creatives] },
    { ...input, creatives: [{ ...input.creatives[0], altText: "" }] },
    { ...input, tourIds: ["x", "x"] },
  ])
    expect(campaignInput.safeParse(bad).success).toBe(false);
  for (const url of [
    "http://x.test",
    "javascript:alert(1)",
    "//x.test",
    "https://name:pass@x.test",
  ])
    expect(httpsUrl.safeParse(url).success).toBe(false);
});
it("accepts placement dimensions without accepting incorrect ratios", () => {
  expect(validCreativeSize("HOME_RAIL_LEFT", 320, 1200)).toBe(true);
  expect(validCreativeSize("HOME_RAIL_LEFT", 120, 600)).toBe(false);
  expect(validCreativeSize("HOME_RAIL_RIGHT", 600, 600)).toBe(false);
  expect(validCreativeSize("HOME_MOBILE_BANNER", 640, 200)).toBe(true);
  expect(validCreativeSize("HOME_MOBILE_BANNER", 100, 100)).toBe(false);
  expect(validCreativeSize("LOGO", 100, 100)).toBe(true);
});
it("endpoint rejects foreign origins and invalidates after an authorized save", async () => {
  const request = (origin: string) =>
    new Request("http://localhost:3000/api/admin/sponsorships", {
      method: "POST",
      headers: { origin, "Content-Type": "application/json" },
      body: JSON.stringify(input),
    });
  expect((await POST(request("https://foreign.test"))).status).toBe(403);
  expect(m.transaction).not.toHaveBeenCalled();
  expect((await POST(request("http://localhost:3000"))).status).toBe(200);
  expect(m.revalidate.mock.calls).toEqual([["/"], ["/admin"]]);
});
