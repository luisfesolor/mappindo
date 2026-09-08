import { DomainError } from "@/lib/errors";
export function assertPublishable(
  provider: { type: string; verifications: { kind: string; status: string }[] },
  imageCount: number,
) {
  const approved = (kind: string) =>
    provider.verifications.some(
      (v) => v.kind === kind && v.status === "APPROVED",
    );
  if (!approved("IDENTITY"))
    throw new DomainError(
      "Necesitas tener tu identidad aprobada antes de publicar.",
    );
  if (provider.type === "PROFESSIONAL_GUIDE" && !approved("PROFESSIONAL"))
    throw new DomainError("Tu acreditación profesional debe estar aprobada.");
  if (imageCount < 1)
    throw new DomainError("Añade al menos una fotografía antes de publicar.");
}
