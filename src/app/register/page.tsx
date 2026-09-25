import { AuthForm } from "@/components/auth-form";
import { publishedLegal } from "@/modules/legal/service";
export const metadata = { robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default async function Page() {
  const [terms, privacy] = await Promise.all([publishedLegal("USER_TERMS"), publishedLegal("PRIVACY_POLICY")]);
  return (
    <section className="wrap narrow">
      <p className="eyebrow">¡Hola!</p>
      <h1>Qué bueno tenerte por aquí :)</h1>
      <AuthForm mode="register" legalVersions={terms && privacy ? { termsId: terms.id, privacyId: privacy.id } : null} />
    </section>
  );
}
