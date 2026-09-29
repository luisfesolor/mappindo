import { AuthSecondaryNav } from "@/components/auth-secondary-nav";
import { MailCheck } from "lucide-react";
import { AuthShell } from "@/components/auth-shell";
import { VerificationResend } from "@/components/verification-resend";
import { safeReturnTo, loginPath } from "@/modules/auth/return-to";

export const metadata = { title: "Verifica tu correo", robots: { index: false, follow: false } };
export default async function Welcome({ searchParams }: { searchParams: Promise<{ returnTo?: string }> }) {
  const returnTo = safeReturnTo((await searchParams).returnTo, "/profile");
  return <AuthShell eyebrow="Verifica tu correo" title="Un paso más para comenzar." description="Revisa tu correo y abre el enlace de verificación." hint="¿No lo encuentras? Revisa spam o solicita otro enlace." secondary={<AuthSecondaryNav items={[{ href: loginPath(returnTo), label: "Ya verifiqué mi correo · Entrar", icon: MailCheck }]} />}>
    <VerificationResend returnTo={returnTo} />
  </AuthShell>;
}
