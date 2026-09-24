import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import { db } from "@/lib/db";
import { DomainError } from "@/lib/errors";

type SignupVersions = { termsId: string; privacyId: string };
export const signupVersions = new AsyncLocalStorage<SignupVersions>();
export async function validateSignupLegal(input: Record<string, unknown>): Promise<SignupVersions> {
  if (input.acceptUserTerms !== true) throw new DomainError("Debes aceptar los Términos de uso.", 422);
  if (input.acceptPrivacyPolicy !== true) throw new DomainError("Debes autorizar el tratamiento de datos.", 422);
  const [terms, privacy] = await Promise.all([
    db().legalDocumentVersion.findFirst({ where: { documentKey: "USER_TERMS", status: "PUBLISHED" } }),
    db().legalDocumentVersion.findFirst({ where: { documentKey: "PRIVACY_POLICY", status: "PUBLISHED" } }),
  ]);
  if (!terms || !privacy) throw new DomainError("El registro aún no está disponible porque faltan documentos legales publicados.", 503);
  if (input.userTermsVersionId !== terms.id || input.privacyPolicyVersionId !== privacy.id)
    throw new DomainError("Los documentos legales cambiaron. Vuelve a leer y aceptar las versiones vigentes.", 409);
  return { termsId: terms.id, privacyId: privacy.id };
}
export async function recordSignupLegal(userId: string) {
  const versions = signupVersions.getStore();
  if (!versions) throw new Error("Signup legal context missing");
  await db().$transaction(async (tx) => {
    await tx.userRole.create({ data: { userId, role: "USER" } });
    await tx.legalAcceptance.createMany({ data: [
      { userId, legalDocumentVersionId: versions.termsId, context: "SIGNUP_USER_TERMS" },
      { userId, legalDocumentVersionId: versions.privacyId, context: "SIGNUP_PRIVACY" },
    ] });
  });
}
