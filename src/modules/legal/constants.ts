export const legalDocuments = {
  USER_TERMS: { label: "Términos de uso", path: "/legal/terminos" },
  PRIVACY_POLICY: { label: "Política de Privacidad", path: "/legal/privacidad" },
  PROVIDER_TERMS: { label: "Términos para guías y anfitriones", path: "/legal/proveedores" },
  RISK_ACKNOWLEDGEMENT: { label: "Reconocimiento de riesgos y seguridad", path: "/legal/riesgos" },
} as const;
export type LegalKey = keyof typeof legalDocuments;
export const legalKeys = Object.keys(legalDocuments) as LegalKey[];
export function legalKey(value: string): LegalKey | null {
  return Object.hasOwn(legalDocuments, value) ? value as LegalKey : null;
}
export const pendingFields = (body: string) => body.match(/\[[^\]\n]{2,}\]/g) ?? [];
