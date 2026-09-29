import { Action } from "@/components/action";
import { AuthShell } from "@/components/auth-shell";
import { safeReturnTo, loginPath } from "@/modules/auth/return-to";
import { onboardingPath } from "@/modules/auth/onboarding";

export const metadata = { title: "Verificación de correo", robots: { index: false, follow: false } };
export default async function EmailVerified({ searchParams }: { searchParams: Promise<{ returnTo?: string; error?: string }> }) {
  const params = await searchParams;
  const returnTo = safeReturnTo(params.returnTo, "/profile");
  // The callback itself grants nothing. Better Auth verifies the token; sign-in and
  // all private pages still enforce the persisted emailVerified value server-side.
  return <AuthShell eyebrow="Tu correo en Mappindo" title={params.error ? "Vamos a intentarlo de nuevo." : "Ya puedes dar el siguiente paso."} description={params.error ? "Este enlace ya no es válido o ha expirado. Solicita uno nuevo para verificar tu correo." : "Si la verificación se completó, inicia sesión para continuar. Tu acceso se comprobará de forma segura al entrar."}>
    <Action href={params.error ? onboardingPath(returnTo) : loginPath(returnTo)}>
      {params.error ? "Solicitar otro enlace" : "Entrar a Mappindo"}
    </Action>
  </AuthShell>;
}
