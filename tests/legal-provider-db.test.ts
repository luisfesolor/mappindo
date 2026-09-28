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
    const plan = await saveTour(draft);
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
});
