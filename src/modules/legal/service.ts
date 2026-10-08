import "server-only";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";
import { admin } from "@/modules/auth/authorization";
import { isPublicProductionHost } from "@/lib/site-indexing";
import { legalKey, legalKeys, pendingFields, type LegalKey } from "./constants";
import type { Prisma } from "@/generated/prisma/client";

export async function publishedLegal(key: LegalKey, tx: Prisma.TransactionClient | ReturnType<typeof db> = db()) {
  return tx.legalDocumentVersion.findFirst({ where: { documentKey: key, status: "PUBLISHED" } });
}
export async function requiredLegal(key: LegalKey, tx: Prisma.TransactionClient | ReturnType<typeof db> = db()) {
  const version = await publishedLegal(key, tx);
  if (!version) throw new DomainError(`El documento ${key} aún no está publicado.`, 503);
  return version;
}
export async function legalInventory() {
  await admin();
  const versions = await db().legalDocumentVersion.findMany({ orderBy: { createdAt: "desc" } });
  return legalKeys.map((key) => ({ key, versions: versions.filter((v) => v.documentKey === key) }));
}
export async function saveLegalDraft(id: string, input: { title: string; revisionLabel: string; publicVersion: string | null; effectiveAt: string | null; body: string }) {
  await admin();
  const current = await db().legalDocumentVersion.findUnique({ where: { id } });
  if (!current || current.status !== "DRAFT") throw new DomainError("Solo puedes editar un borrador.", 409);
  if (!input.title.trim() || !input.body.trim() || !input.revisionLabel.trim()) throw new DomainError("Completa título, revisión y contenido.", 422);
  const effectiveAt = input.effectiveAt ? new Date(`${input.effectiveAt}T00:00:00Z`) : null;
  if (effectiveAt && Number.isNaN(effectiveAt.getTime())) throw new DomainError("Fecha efectiva inválida.", 422);
  return db().legalDocumentVersion.update({ where: { id, status: "DRAFT" }, data: {
    title: input.title, revisionLabel: input.revisionLabel, publicVersion: input.publicVersion || null,
    effectiveAt, body: input.body,
  } });
}
export async function createLegalDraft(key: LegalKey) {
  const user = await admin();
  return db().$transaction(async (tx) => {
    const existing = await tx.legalDocumentVersion.findFirst({ where: { documentKey: key, status: "DRAFT" } });
    if (existing) throw new DomainError("Ya existe un borrador para este documento.", 409);
    const current = await publishedLegal(key, tx);
    if (!current) throw new DomainError("Aún no hay una versión publicada para copiar.", 409);
    return tx.legalDocumentVersion.create({ data: {
      documentKey: key, title: current.title, revisionLabel: "", body: current.body,
      createdById: user.id, status: "DRAFT",
    } });
  });
}
export async function publishLegalDraft(id: string, confirmPendingFields: boolean) {
  const user = await admin();
  return db().$transaction(async (tx) => {
    const draft = await tx.legalDocumentVersion.findUnique({ where: { id } });
    if (!draft || !legalKey(draft.documentKey) || draft.status !== "DRAFT") throw new DomainError("Borrador no disponible.", 409);
    await tx.$queryRaw`SELECT 1 AS locked FROM pg_advisory_xact_lock(hashtext(${draft.documentKey}))`;
    const current = await tx.legalDocumentVersion.findUnique({ where: { id } });
    if (!current || current.status !== "DRAFT") throw new DomainError("El borrador ya no está disponible.", 409);
    if (!current.publicVersion?.trim() || !current.effectiveAt || !current.title.trim() || !current.body.trim())
      throw new DomainError("Completa versión pública, fecha efectiva y contenido antes de publicar.", 422);
    if (pendingFields(current.body).length && isPublicProductionHost())
      throw new DomainError("Resuelve los campos pendientes antes de publicar en producción.", 409);
    if (pendingFields(current.body).length && !confirmPendingFields)
      throw new DomainError("Este documento contiene campos pendientes. Confirma expresamente la publicación.", 409);
    await tx.legalDocumentVersion.updateMany({ where: { documentKey: current.documentKey, status: "PUBLISHED" }, data: { status: "ARCHIVED" } });
    const published = await tx.legalDocumentVersion.update({ where: { id, status: "DRAFT" }, data: {
      status: "PUBLISHED", publishedAt: new Date(), publishedById: user.id,
    } });
    await tx.adminAction.create({ data: {
      actorId: user.id, action: "LEGAL_PUBLISH", targetId: published.id,
      note: `${published.documentKey} · ${published.publicVersion} · ${published.publishedAt?.toISOString()}`,
    } });
    return published;
  }, { isolationLevel: "Serializable" });
}
