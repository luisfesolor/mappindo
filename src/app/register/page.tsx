import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
import { publishedLegal } from "@/modules/legal/service";
import { safeReturnTo } from "@/modules/auth/return-to";
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const returnTo = safeReturnTo((await searchParams).returnTo, "/profile");
  const [terms, privacy] = await Promise.all([publishedLegal("USER_TERMS"), publishedLegal("PRIVACY_POLICY")]);
  return (
    <AuthShell eyebrow="¡Hola!" title="Qué bueno tenerte por aquí :)" accentSuffix=":)">
      <AuthForm mode="register" returnTo={returnTo} legalVersions={terms && privacy ? { termsId: terms.id, privacyId: privacy.id } : null} />
    </AuthShell>
  );
}
