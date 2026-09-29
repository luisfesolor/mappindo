import { AuthForm } from "@/components/auth-form";
import { Action } from "@/components/action";
import { AuthShell } from "@/components/auth-shell";
export const metadata = { robots: { index: false, follow: false } };
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  const usable = Boolean(token) && !error;
  return (
    <AuthShell eyebrow="¡Hola de nuevo!" title={usable ? "Un nuevo comienzo." : "Necesitamos un nuevo enlace."} description={usable ? "Elige una contraseña nueva de al menos 8 caracteres. Cerraremos tus sesiones anteriores para proteger tu cuenta." : "Este enlace ya no es válido o ha expirado. Te enviaremos otro para que puedas volver."}>
      {usable ? <AuthForm mode="reset" token={token} /> : <Action href="/forgot-password">Solicitar otro enlace</Action>}
    </AuthShell>
  );
}
