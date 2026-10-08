import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { ensurePublishedLegal } from "./helpers/legal-db";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";

vi.mock("server-only", () => ({}));
const mocks = vi.hoisted(() => ({ admin: vi.fn(), db: vi.fn() }));
vi.mock("@/modules/auth/authorization", () => ({ admin: mocks.admin }));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
import { createLegalDraft, publishedLegal, publishLegalDraft, saveLegalDraft } from "@/modules/legal/service";
import { recordSignupLegal, signupVersions, validateSignupLegal } from "@/modules/legal/signup";

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")("legal versions and acceptance on isolated PostgreSQL", () => {
  let client: PrismaClient;
  let adminId: string;
  beforeAll(async () => {
    expect(process.env.NODE_ENV).toBe("test");
    expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(/^\/mappindo_e1b_test_[a-f0-9]{12}$/);
    client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });
    mocks.db.mockImplementation(() => client);
    adminId = `legal-admin-${crypto.randomUUID()}`;
    await client.user.create({ data: { id: adminId, name: "Legal admin", email: `${adminId}@example.test`, emailVerified: true } });
    mocks.admin.mockResolvedValue({ id: adminId });
    await ensurePublishedLegal(client, "USER_TERMS");
    await ensurePublishedLegal(client, "PRIVACY_POLICY");
  });
  afterAll(async () => { if (client) await client.$disconnect(); });

  it("keeps drafts private, confirms placeholders, archives old text and audits publication", async () => {
    for (const key of ["USER_TERMS", "PRIVACY_POLICY", "PROVIDER_TERMS", "RISK_ACKNOWLEDGEMENT"] as const) {
      const imported = await client.legalDocumentVersion.findUniqueOrThrow({ where: { id: `legal-r02-${key.toLowerCase()}` } });
      expect(imported).toMatchObject({ documentKey: key, revisionLabel: "R02", status: "DRAFT", publicVersion: null, effectiveAt: null });
      expect(imported.body).toBe(await readFile(new URL(`../prisma/legal-r02/${key}.md`, import.meta.url), "utf8"));
    }
    execFileSync(process.execPath, ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"], { env: { ...process.env, MAPPINDO_SEED_DEMO: "0", MAPPINDO_SEED_HOME_PAGINATION: "0" } });
    expect(await client.legalDocumentVersion.count({ where: { id: { startsWith: "legal-r02-" } } })).toBe(4);
    const original = await publishedLegal("USER_TERMS");
    expect(original).not.toBeNull();
    const imported = await client.legalDocumentVersion.findUniqueOrThrow({ where: { id: "legal-r02-user_terms" } });
    expect(imported).toMatchObject({ documentKey: "USER_TERMS", revisionLabel: "R02", status: "DRAFT", publicVersion: null, effectiveAt: null });
    const draft = await client.legalDocumentVersion.findFirst({ where: { documentKey: "USER_TERMS", status: "DRAFT" } }) ?? await createLegalDraft("USER_TERMS");
    expect(draft.status).toBe("DRAFT");
    expect((await publishedLegal("USER_TERMS"))?.id).toBe(original?.id);
    await saveLegalDraft(draft.id, { title: "Términos de prueba", revisionLabel: "TEST-2", publicVersion: "test-2", effectiveAt: "2026-09-24", body: "# Términos de prueba\n\nTexto [PENDIENTE]." });
    await expect(publishLegalDraft(draft.id, false)).rejects.toThrow(/campos pendientes/i);
    expect((await publishedLegal("USER_TERMS"))?.id).toBe(original?.id);
    vi.stubEnv("APP_ORIGIN", "https://mappindo.com");
    vi.stubEnv("MAPPINDO_NOINDEX", "1");
    await expect(publishLegalDraft(draft.id, true)).rejects.toThrow(/campos pendientes antes de publicar en producción/i);
    vi.unstubAllEnvs();
    const published = await publishLegalDraft(draft.id, true);
    expect((await publishedLegal("USER_TERMS"))?.id).toBe(published.id);
    expect((await client.legalDocumentVersion.findUniqueOrThrow({ where: { id: original!.id } })).status).toBe("ARCHIVED");
    await expect(client.legalDocumentVersion.update({ where: { id: published.id }, data: { body: "Alterado" } })).rejects.toThrow();
    await expect(client.legalDocumentVersion.update({ where: { id: original!.id }, data: { body: "Alterado" } })).rejects.toThrow();
    expect(await client.adminAction.count({ where: { actorId: adminId, action: "LEGAL_PUBLISH", targetId: published.id } })).toBe(1);
    const next = await createLegalDraft("USER_TERMS");
    expect(next.body).toBe(published.body);
    expect(next.publicVersion).toBeNull();
    expect(next.effectiveAt).toBeNull();
  });

  it("requires two current and separate signup consents, then records immutable versions once", async () => {
    const terms = await publishedLegal("USER_TERMS");
    const privacy = await publishedLegal("PRIVACY_POLICY");
    const input = { acceptUserTerms: true, acceptPrivacyPolicy: true, userTermsVersionId: terms!.id, privacyPolicyVersionId: privacy!.id };
    await expect(validateSignupLegal({ ...input, acceptUserTerms: false })).rejects.toThrow(/Términos/);
    await expect(validateSignupLegal({ ...input, acceptPrivacyPolicy: false })).rejects.toThrow(/datos/);
    await expect(validateSignupLegal({ ...input, userTermsVersionId: "old" })).rejects.toThrow(/cambiaron/);
    await expect(validateSignupLegal({ ...input, privacyPolicyVersionId: "old" })).rejects.toThrow(/cambiaron/);
    const versions = await validateSignupLegal(input);
    const userId = `legal-signup-${crypto.randomUUID()}`;
    await client.user.create({ data: { id: userId, name: "Signup legal", email: `${userId}@example.test` } });
    await signupVersions.run(versions, () => recordSignupLegal(userId));
    const accepted = await client.legalAcceptance.findMany({ where: { userId } });
    expect(accepted.map((row) => row.context).sort()).toEqual(["SIGNUP_PRIVACY", "SIGNUP_USER_TERMS"]);
    expect(accepted.map((row) => row.legalDocumentVersionId).sort()).toEqual([terms!.id, privacy!.id].sort());
    await expect(signupVersions.run(versions, () => recordSignupLegal(userId))).rejects.toThrow();
    expect(await client.legalAcceptance.count({ where: { userId } })).toBe(2);
    await expect(client.legalAcceptance.update({ where: { id: accepted[0].id }, data: { context: "CHANGED" } })).rejects.toThrow();
  });
  it("rejects non-admin editing and publication", async () => {
    const draft = await client.legalDocumentVersion.findFirstOrThrow({ where: { documentKey: "USER_TERMS", status: "DRAFT" } });
    mocks.admin.mockRejectedValueOnce(new Error("ADMIN required"));
    await expect(saveLegalDraft(draft.id, { title: draft.title, revisionLabel: draft.revisionLabel, publicVersion: null, effectiveAt: null, body: draft.body })).rejects.toThrow("ADMIN required");
    mocks.admin.mockRejectedValueOnce(new Error("ADMIN required"));
    await expect(publishLegalDraft(draft.id, false)).rejects.toThrow("ADMIN required");
  });
});
