import { AuthForm } from "@/components/auth-form";
import { AuthShell } from "@/components/auth-shell";
export const metadata = { robots: { index: false, follow: false } };
export default function Page() {
  return (
    <AuthShell eyebrow="¡Hola de nuevo!" title="Te ayudamos a volver." description="Escribe tu correo y te enviaremos un enlace para crear una nueva contraseña.">
      <AuthForm mode="forgot" />
    </AuthShell>
  );
}
