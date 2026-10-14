import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ensurePublishedLegal } from "./helpers/legal-db";
vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ providerActor: vi.fn(), db: vi.fn() }));
vi.mock("@/modules/auth/authorization", () => ({ providerActor: mocks.providerActor }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/rate-limit", () => ({ limitActor: vi.fn() }));
import { changeStatus, ProviderTermsRequired, saveTour } from "@/modules/tours/service";
import { PATCH } from "@/app/api/tours/[id]/route";

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")("provider legal publish gate", () => {
  let client: PrismaClient;
  let userId: string;
  let providerId: string;
  let tourId: string;
  let termsId: string;
  beforeAll(async () => {
    expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/^\/mappindo_e1b_test_[a-f0-9]{12}$/);
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
    mocks.db.mockImplementation(() => client);
    userId = `legal-provider-${crypto.randomUUID()}`;
    await client.user.create({ data: { id: userId, name: "Legal provider", email: `${userId}@example.test`, emailVerified: true, roles: { create: { role: "PROVIDER" } } } });
    const provider = await client.providerProfile.create({ data: {
      userId, type: "LOCAL_HOST", displayName: "Legal provider", city: "Bogotá", bio: "", languages: ["es"],
      verifications: { create: { kind: "IDENTITY", status: "APPROVED" } },
    } });
    providerId = provider.id;
    mocks.providerActor.mockResolvedValue({ id: userId, provider: { id: providerId } });
    await client.tourCategory.upsert({ where: { id: "culture" }, create: { id: "culture", name: "Cultura" }, update: {} });
    termsId = (await ensurePublishedLegal(client, "PROVIDER_TERMS")).id;
  });
  afterAll(async () => { if (client) await client.$disconnect(); });
  it("allows drafting before consent, requires current terms to publish, then resumes after acceptance", async () => {
    const draft = {
      name: "Plan legal sintético", city: "Bogotá", area: "Centro", categoryId: "culture" as const,
      description: "Prueba de publicación", durationMinutes: 90, priceCop: 50000,
      minGuests: 1, maxGuests: 4, languages: ["es" as const], includes: "Recorrido", excludes: "Transporte",
      recommendations: "", cancellationPolicy: "Cancelación sintética",
      stops: [{ name: "Plaza de prueba", description: "", durationMinutes: 20, address: "Centro", latitude: 4.6, longitude: -74.1 }],
    };
    await client.providerVerification.update({ where: { providerId_kind: { providerId, kind: "IDENTITY" } }, data: { status: "PENDING" } });
    const plan = await saveTour(draft);
    expect(plan.status).toBe("DRAFT");
    await expect(changeStatus(plan.id, "PUBLISHED")).rejects.toThrow("identidad");
    await client.providerVerification.update({ where: { providerId_kind: { providerId, kind: "IDENTITY" } }, data: { status: "APPROVED" } });
    tourId = plan.id;
    await saveTour({ ...draft, description: "Borrador editado" }, tourId);
    await client.platformSettings.update({ where: { id: "platform" }, data: { providerPublishingEnabled: false } });
    try {
      await saveTour({ ...draft, description: "Otro cambio en borrador" }, tourId);
      await expect(changeStatus(tourId, "PUBLISHED")).rejects.toMatchObject({
        status: 503, message: "La publicación de nuevos planes está temporalmente pausada.",
      });
    } finally {
      await client.platformSettings.update({ where: { id: "platform" }, data: { providerPublishingEnabled: true } });
    }
    await client.tour.update({ where: { id: tourId }, data: { coverPhotoUrl: "https://example.test/legal-test.jpg" } });
    await expect(changeStatus(tourId, "PUBLISHED")).rejects.toBeInstanceOf(ProviderTermsRequired);
    expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("DRAFT");
    await expect(changeStatus(tourId, "PUBLISHED", { versionId: "wrong", accepted: true })).rejects.toBeInstanceOf(ProviderTermsRequired);
    await changeStatus(tourId, "PUBLISHED", { versionId: termsId, accepted: true });
    await client.platformSettings.update({ where: { id: "platform" }, data: { providerPublishingEnabled: false } });
    try {
      await changeStatus(tourId, "PAUSED");
      await expect(changeStatus(tourId, "PUBLISHED")).rejects.toMatchObject({ status: 503 });
    } finally {
      await client.platformSettings.update({ where: { id: "platform" }, data: { providerPublishingEnabled: true } });
    }
    expect(await client.legalAcceptance.count({ where: { userId, context: "PROVIDER_PUBLISH", legalDocumentVersionId: termsId } })).toBe(1);
    await changeStatus(tourId, "PUBLISHED");
    expect(await client.legalAcceptance.count({ where: { userId, context: "PROVIDER_PUBLISH", legalDocumentVersionId: termsId } })).toBe(1);
    await changeStatus(tourId, "PAUSED");
    await client.legalDocumentVersion.update({ where: { id: termsId }, data: { status: "ARCHIVED" } });
    const newer = await client.legalDocumentVersion.create({ data: {
      documentKey: "PROVIDER_TERMS", title: "Nuevos términos sintéticos", revisionLabel: "TEST-2",
      publicVersion: "test-2-provider", effectiveAt: new Date("2026-09-24T00:00:00Z"),
      status: "PUBLISHED", body: "# Nuevos términos sintéticos\n\nTexto de prueba.",
      publishedAt: new Date(), publishedById: "legal-fixture-publisher",
    } });
    await expect(changeStatus(tourId, "PUBLISHED")).rejects.toMatchObject({ versionId: newer.id });
    await changeStatus(tourId, "PUBLISHED", { versionId: newer.id, accepted: true });
    expect(await client.legalAcceptance.count({ where: { userId, context: "PROVIDER_PUBLISH" } })).toBe(2);
  });
  it("publishes identity-approved providers independently of professional approval", async () => {
    const currentTerms = await client.legalDocumentVersion.findFirstOrThrow({ where: { documentKey: "PROVIDER_TERMS", status: "PUBLISHED" } });
    await client.providerVerification.upsert({ where: { providerId_kind: { providerId, kind: "PROFESSIONAL" } }, create: { providerId, kind: "PROFESSIONAL", status: "REJECTED" }, update: { status: "REJECTED" } });
    await changeStatus(tourId, "PAUSED");
    // The service reads live provider type and approvals, never a badge or admin role.
    expect((await changeStatus(tourId, "PUBLISHED", { versionId: currentTerms.id, accepted: true })).status).toBe("PUBLISHED");
    await changeStatus(tourId, "PAUSED");
    await client.providerVerification.update({ where: { providerId_kind: { providerId, kind: "IDENTITY" } }, data: { status: "PENDING" } });
    await expect(changeStatus(tourId, "PUBLISHED")).rejects.toThrow("identidad");
    await client.providerVerification.update({ where: { providerId_kind: { providerId, kind: "IDENTITY" } }, data: { status: "APPROVED" } });
    await client.providerProfile.update({ where: { id: providerId }, data: { type: "PROFESSIONAL_GUIDE" } });
    await client.userRole.create({ data: { userId, role: "ADMIN" } });
    expect((await changeStatus(tourId, "PUBLISHED")).status).toBe("PUBLISHED");
    await changeStatus(tourId, "PAUSED");
    await client.providerVerification.update({ where: { providerId_kind: { providerId, kind: "PROFESSIONAL" } }, data: { status: "APPROVED" } });
    expect((await changeStatus(tourId, "PUBLISHED")).status).toBe("PUBLISHED");
  });
  it.each([
    ["LOCAL_HOST", "APPROVED", null, true],
    ["LOCAL_HOST", "PENDING", null, false],
    ["PROFESSIONAL_GUIDE", "APPROVED", null, true],
    ["PROFESSIONAL_GUIDE", "APPROVED", "PENDING", true],
    ["PROFESSIONAL_GUIDE", "APPROVED", "REJECTED", true],
    ["PROFESSIONAL_GUIDE", "APPROVED", "APPROVED", true],
    ["PROFESSIONAL_GUIDE", "PENDING", "APPROVED", false],
  ] as const)("real publication matrix %s identity=%s qualification=%s", async (type, identity, qualification, allowed) => {
    await client.providerProfile.update({ where: { id: providerId }, data: { type } });
    await client.providerVerification.update({ where: { providerId_kind: { providerId, kind: "IDENTITY" } }, data: { status: identity } });
    await client.providerVerification.deleteMany({ where: { providerId, kind: "PROFESSIONAL" } });
    if (qualification) await client.providerVerification.create({ data: { providerId, kind: "PROFESSIONAL", status: qualification } });
    await saveTour({ name: "Plan editado", city: "Bogotá", area: "Centro", categoryId: "culture", description: "Plan sintético editado", durationMinutes: 90, priceCop: 50000, minGuests: 1, maxGuests: 4, languages: ["es"], includes: "Recorrido", excludes: "Transporte", recommendations: "", cancellationPolicy: "Prueba", stops: [{ name: "Plaza", description: "", durationMinutes: 20, address: "Centro", latitude: 4.6, longitude: -74.1 }] }, tourId);
    const response = await PATCH(new Request(`http://localhost:3000/api/tours/${tourId}`, {
      method: "PATCH", headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ status: "PUBLISHED" }),
    }), { params: Promise.resolve({ id: tourId }) });
    if (allowed) { expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ status: "PUBLISHED" }); }
    else { expect(response.status).toBe(400); expect(await response.json()).toMatchObject({ error: expect.stringContaining("identidad") }); expect((await client.tour.findUniqueOrThrow({ where: { id: tourId } })).status).toBe("DRAFT"); }
  });

});
