import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
export const metadata = { robots: { index: false, follow: false } };
import { safeReturnTo } from "@/modules/auth/return-to";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ returnTo?: string }>;
}) {
  const returnTo = safeReturnTo((await searchParams).returnTo);
  return (
    <AuthShell eyebrow="¡Hola!" title="Qué bueno verte :)" accentSuffix=":)">
      <AuthForm mode="login" returnTo={returnTo} />
    </AuthShell>
  );
}
