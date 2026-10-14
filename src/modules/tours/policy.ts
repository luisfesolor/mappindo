import { DomainError } from "@/lib/errors";
type ProviderEligibility = {
  type: string;
  verifications: { kind: string; status: string }[];
};
export function requiresVerification(type: string, kind: string) {
  // Publication eligibility is independent of the provider's professional type.
  void type;
  return kind === "IDENTITY";
}
export function missingProviderApproval(provider: ProviderEligibility) {
  const approved = (kind: string) =>
    provider.verifications.some(
      (v) => v.kind === kind && v.status === "APPROVED",
    );
  if (!approved("IDENTITY"))
    return "Necesitas tener tu identidad aprobada antes de publicar.";
  return null;
}
export function assertPublishable(
  provider: ProviderEligibility,
  imageCount: number,
) {
  const missing = missingProviderApproval(provider);
  if (missing) throw new DomainError(missing);
  if (imageCount < 1)
    throw new DomainError("Añade al menos una fotografía antes de publicar.");
}
