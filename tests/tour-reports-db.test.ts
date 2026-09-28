import "dotenv/config";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ actor: vi.fn(), admin: vi.fn(), db: vi.fn(), limitActor: vi.fn() }));
vi.mock("@/modules/auth/authorization", () => ({ actor: mocks.actor, admin: mocks.admin }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: mocks.limitActor }));

import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { DomainError } from "@/lib/errors";
import { POST } from "@/app/api/tours/[id]/reports/route";
import { PATCH } from "@/app/api/admin/reports/[id]/route";

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")("plan reports in isolated PostgreSQL", () => {
  let db: PrismaClient;
  let reporterId: string;
  let adminId: string;
  let providerId: string;
  let categoryId: string;
  let prefix: string;
  let sequence = 0;
  const good = { reason: "SAFETY", details: "Un detalle suficiente para revisar el reporte." };
  const post = (id: string, body: unknown = good, origin = "http://localhost:3000") =>
    POST(new Request(`http://localhost:3000/api/tours/${id}/reports`, {
      method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body),
    }), { params: Promise.resolve({ id }) });
  const patch = (id: string, action: string, origin = "http://localhost:3000") =>
    PATCH(new Request(`http://localhost:3000/api/admin/reports/${id}`, {
      method: "PATCH", headers: { origin, "content-type": "application/json" }, body: JSON.stringify({ action }),
    }), { params: Promise.resolve({ id }) });
  const tour = async () => {
    const n = ++sequence;
    return db.tour.create({ data: {
      providerId, categoryId, slug: `${prefix}-plan-${n}`, city: "Bogotá", citySlug: "bogota",
      name: `Plan de prueba ${n}`, description: "Plan sintético", durationMinutes: 60,
      priceCop: 50000, minGuests: 1, maxGuests: 4, languages: ["es"],
      includes: "", excludes: "", recommendations: "", cancellationPolicy: "Prueba",
      status: "PUBLISHED",
    } });
  };

  beforeAll(async () => {
    expect(process.env.NODE_ENV).toBe("test");
    expect(["localhost", "127.0.0.1"]).toContain(new URL(process.env.DATABASE_URL!).hostname);
    db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL, max: 5 }) });
    mocks.db.mockReturnValue(db);
    prefix = `tour-reports-test-${crypto.randomUUID()}`;
    reporterId = `${prefix}-reporter`;
    adminId = `${prefix}-admin`;
    providerId = `${prefix}-provider`;
    categoryId = `${prefix}-category`;
    await db.user.createMany({ data: [
      { id: reporterId, name: "Reporter QA", email: `${prefix}-reporter@example.test`, emailVerified: true },
      { id: adminId, name: "Admin QA", email: `${prefix}-admin@example.test`, emailVerified: true },
    ] });
    await db.providerProfile.create({ data: {
      id: providerId, userId: adminId, type: "LOCAL_HOST", displayName: "Host QA",
      city: "Bogotá", bio: "", languages: ["es"],
    } });
    await db.tourCategory.create({ data: { id: categoryId, name: "Report QA" } });
  });
  afterAll(async () => { await db?.$disconnect(); });
  beforeEach(() => {
    vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    vi.stubEnv("MAPPINDO_DEV_ORIGINS", "");
    mocks.actor.mockReset().mockResolvedValue({ id: reporterId });
    mocks.admin.mockReset().mockResolvedValue({ id: adminId });
    mocks.limitActor.mockReset().mockResolvedValue(undefined);
  });
  afterEach(() => vi.unstubAllEnvs());

  it("rejects anonymous and untrusted-origin writes", async () => {
    const plan = await tour();
    mocks.actor.mockRejectedValueOnce(new DomainError("Inicia sesión.", 401));
    expect((await post(plan.id)).status).toBe(401);
    expect((await post(plan.id, good, "https://evil.example")).status).toBe(403);
    expect(await db.tourReport.count({ where: { tourId: plan.id } })).toBe(0);
  });
  it("validates reason and bounded details, and rejects client-owned fields", async () => {
    const plan = await tour();
    expect((await post(plan.id, { ...good, reason: "FALSE" })).status).toBe(422);
    expect((await post(plan.id, { ...good, details: "too short" })).status).toBe(422);
    expect((await post(plan.id, { ...good, details: "x".repeat(2001) })).status).toBe(422);
    expect((await post(plan.id, { ...good, status: "RESOLVED", reporterId: adminId })).status).toBe(422);
    expect(await db.tourReport.count({ where: { tourId: plan.id } })).toBe(0);
  });
  it("rejects a missing or unpublished plan", async () => {
    expect((await post(`${prefix}-missing`)).status).toBe(404);
    const plan = await tour();
    await db.tour.update({ where: { id: plan.id }, data: { status: "DRAFT" } });
    expect((await post(plan.id)).status).toBe(404);
  });
  it("persists server snapshots without changing publication or moderation", async () => {
    const plan = await tour();
    const response = await post(plan.id);
    expect(response.status).toBe(201);
    const report = await db.tourReport.findFirstOrThrow({ where: { tourId: plan.id } });
    expect(report).toMatchObject({
      reporterId, tourId: plan.id, tourNameSnapshot: plan.name,
      tourPathSnapshot: `/experiences/${plan.citySlug}/${plan.slug}`,
      reason: "SAFETY", details: good.details, status: "OPEN",
      resolvedAt: null, resolvedById: null,
    });
    const unchanged = await db.tour.findUniqueOrThrow({ where: { id: plan.id } });
    expect(unchanged.status).toBe("PUBLISHED");
    expect(unchanged.moderationBlockedAt).toBeNull();
    expect(mocks.limitActor).toHaveBeenCalledWith(reporterId, "tour-report", 3);
  });
  it("rejects duplicate OPEN reports including concurrent submissions", async () => {
    const plan = await tour();
    const responses = await Promise.all([post(plan.id), post(plan.id)]);
    expect(responses.map((response) => response.status).sort()).toEqual([201, 409]);
    expect(await db.tourReport.count({ where: { tourId: plan.id, status: "OPEN" } })).toBe(1);
    expect((await post(plan.id)).status).toBe(409);
  });
  it("applies the existing account rate limiter", async () => {
    const plan = await tour();
    mocks.limitActor.mockRejectedValueOnce(new DomainError("Demasiados intentos.", 429));
    expect((await post(plan.id)).status).toBe(429);
    expect(await db.tourReport.count({ where: { tourId: plan.id } })).toBe(0);
    expect(mocks.limitActor).toHaveBeenCalledWith(reporterId, "tour-report", 3);
  });
  it.each(["RESOLVE", "DISMISS"])("lets Admin %s with audit and then accepts a fresh report", async (action) => {
    const plan = await tour();
    expect((await post(plan.id)).status).toBe(201);
    const first = await db.tourReport.findFirstOrThrow({ where: { tourId: plan.id } });
    const reviewer = await patch(first.id, action);
    expect(reviewer.status).toBe(200);
    const reviewed = await db.tourReport.findUniqueOrThrow({ where: { id: first.id } });
    expect(reviewed.status).toBe(action === "RESOLVE" ? "RESOLVED" : "DISMISSED");
    expect(reviewed.resolvedAt).toBeInstanceOf(Date);
    expect(reviewed.resolvedById).toBe(adminId);
    expect(await db.adminAction.findFirst({ where: {
      actorId: adminId, targetId: first.id,
      action: action === "RESOLVE" ? "TOUR_REPORT_RESOLVE" : "TOUR_REPORT_DISMISS",
    } })).not.toBeNull();
    expect((await post(plan.id)).status).toBe(201);
    expect(await db.tourReport.count({ where: { tourId: plan.id } })).toBe(2);
    expect((await patch(first.id, action)).status).toBe(409);
  });
  it("keeps status Admin-only and does not permit arbitrary actions", async () => {
    const plan = await tour();
    await post(plan.id);
    const report = await db.tourReport.findFirstOrThrow({ where: { tourId: plan.id } });
    mocks.admin.mockRejectedValueOnce(new DomainError("Sin permiso.", 403));
    expect((await patch(report.id, "RESOLVE")).status).toBe(403);
    expect((await patch(report.id, "DELETE")).status).toBe(422);
    expect((await patch(report.id, "RESOLVE", "https://evil.example")).status).toBe(403);
    expect((await db.tourReport.findUniqueOrThrow({ where: { id: report.id } })).status).toBe("OPEN");
  });
  it("preserves name and original path when the plan is deleted", async () => {
    const plan = await tour();
    await post(plan.id);
    await db.tour.delete({ where: { id: plan.id } });
    const report = await db.tourReport.findFirstOrThrow({ where: { reporterId, tourNameSnapshot: plan.name } });
    expect(report.tourId).toBeNull();
    expect(report.tourNameSnapshot).toBe(plan.name);
    expect(report.tourPathSnapshot).toBe(`/experiences/bogota/${plan.slug}`);
  });
});
