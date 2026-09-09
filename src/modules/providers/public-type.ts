export function publicProviderType(provider: {
  type: string;
  verifications: { kind: string; status: string }[];
}) {
  return provider.type === "PROFESSIONAL_GUIDE" &&
    provider.verifications.some(
      (v) => v.kind === "PROFESSIONAL" && v.status === "APPROVED",
    )
    ? "PROFESSIONAL_GUIDE"
    : "LOCAL_HOST";
}
