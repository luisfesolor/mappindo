import type { PrismaClient, LegalDocumentKey } from "@/generated/prisma/client";

export async function ensurePublishedLegal(client: PrismaClient, key: LegalDocumentKey) {
  const current = await client.legalDocumentVersion.findFirst({ where: { documentKey: key, status: "PUBLISHED" } });
  if (current) return current;
  const publisherId = "legal-fixture-publisher";
  if (!await client.user.findUnique({ where: { id: publisherId } }))
    await client.user.create({ data: { id: publisherId, name: "Legal test publisher", email: "legal-fixture-publisher@example.test", emailVerified: true } });
  return client.legalDocumentVersion.create({ data: {
    id: `legal-fixture-${key.toLowerCase()}`,
    documentKey: key, title: `Documento sintético ${key}`, revisionLabel: "TEST",
    publicVersion: "test-1", effectiveAt: new Date("2026-01-01T00:00:00Z"),
    status: "PUBLISHED", body: `# Documento sintético ${key}\n\nTexto de prueba.`,
    publishedAt: new Date("2026-01-01T00:00:00Z"), publishedById: publisherId,
  } });
}
