"use client";
import { Action } from "@/components/action";
import { useRouter } from "next/navigation";
import { useRef, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { PasswordField } from "./password-field";
import { AuthSecondaryNav } from "./auth-secondary-nav";
import { ArrowLeft, KeyRound, MailCheck, UserPlus } from "lucide-react";
import { authClient } from "@/modules/auth/client";
import { safeReturnTo, CREATE_PLAN_PATH } from "@/modules/auth/return-to";
import { onboardingPath, verificationCallback } from "@/modules/auth/onboarding";
const subscribe = () => () => {};
export function AuthForm({
  mode,
  token,
  returnTo = "/",
  legalVersions,
}: {
  mode: "login" | "register" | "forgot" | "reset";
  token?: string;
  returnTo?: string;
  legalVersions?: { termsId: string; privacyId: string } | null;
}) {
  const router = useRouter();
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const [message, setMessage] = useState("");
  const [emailValue, setEmailValue] = useState("");
  const [invalid, setInvalid] = useState(false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const navigating = useRef(false);
  const [passwordRevision, setPasswordRevision] = useState(0);
  const [complete, setComplete] = useState(false);
  if (complete) return <div className="stack auth-complete" role="status">
    <p>{mode === "forgot" ? "Si hay una cuenta asociada, recibirás el correo. Revisa spam." : "Contraseña actualizada. Ya puedes volver a entrar."}</p>
    <Action href="/login">Volver a entrar</Action>
    {mode === "forgot" && <Action variant="text" onClick={() => { setComplete(false); submitting.current = false; }}>Usar otro correo</Action>}
  </div>;
  return (
    <form
      method="post"
      className="stack auth-form"
      onInput={() => setInvalid(false)}
      onSubmit={async (e) => {
        e.preventDefault();
        if (submitting.current) return;
        submitting.current = true;
        const form = e.currentTarget;
        setBusy(true);
        setMessage("");
        setInvalid(false);
        const f = new FormData(e.currentTarget);
        const email = String(f.get("email") ?? "");
        const password = String(f.get("password") ?? "");
        const confirmPassword = String(f.get("confirmPassword") ?? "");
        if (mode === "register" && password !== confirmPassword) {
          setInvalid(true);
          setMessage("Las contraseñas no coinciden.");
          setBusy(false);
          submitting.current = false;
          return;
        }
        try {
          const result =
              mode === "register"
                ? await fetch("/api/auth/sign-up/email", {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({
                    name: String(f.get("name")),
                    email,
                    password,
                    confirmPassword,
                    acceptUserTerms: f.get("acceptUserTerms") === "on",
                    acceptPrivacyPolicy: f.get("acceptPrivacyPolicy") === "on",
                    userTermsVersionId: legalVersions?.termsId,
                    privacyPolicyVersionId: legalVersions?.privacyId,
                    callbackURL: verificationCallback(returnTo),
                  }),
                }).then(async (r) => ({ error: r.ok ? null : await r.json() }))
              : mode === "login"
                ? await authClient.signIn.email({ email, password })
                : mode === "forgot"
                  ? await authClient.requestPasswordReset({
                      email,
                      redirectTo: "/reset-password",
                    })
                  : await authClient.resetPassword({
                      newPassword: password,
                      token: token ?? "",
                    });
          if (result.error) {
            setInvalid(true);
            setMessage(
              mode === "login"
                ? "No pudimos iniciar sesión. Revisa tus datos y verifica tu correo."
                : mode === "register" && typeof result.error === "object" && result.error !== null && "error" in result.error && typeof result.error.error === "string"
                  ? result.error.error
                  : mode === "reset"
                    ? "Este enlace ya no es válido o ha expirado. Solicita uno nuevo para crear tu contraseña."
                    : "No pudimos completar la solicitud. Revisa los datos o inténtalo más tarde.",
            );
          } else if (mode === "login") {
            router.replace(safeReturnTo(returnTo) === CREATE_PLAN_PATH ? "/?createPlan=1" : safeReturnTo(returnTo));
            router.refresh();
          } else {
            form.reset();
            setEmailValue("");
            // PasswordField is controlled: remounting clears both its value and
            // visibility, as well as clearing native autofilled form controls.
            setPasswordRevision(value => value + 1);
            if (mode === "register") {
              navigating.current = true;
              router.replace(onboardingPath(returnTo));
              return;
            }
            setComplete(true);
            if (mode === "reset") window.history.replaceState(null, "", "/reset-password");
          }
        } catch {
          setMessage("No pudimos conectar. Inténtalo de nuevo.");
        } finally {
          if (!navigating.current) {
            setBusy(false);
            submitting.current = false;
          }
        }
      }}
    >
      {mode === "register" && (
        <label>
          Nombre público
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
            aria-describedby="registration-name-help"
          />
          <small id="registration-name-help">Escribe tu nombre. Así te verán otras personas en Mappindo.</small>
        </label>
      )}
      {mode !== "reset" && (
        <label>
          Correo electrónico
          <input
            name="email"
            value={emailValue}
            onChange={(event) => setEmailValue(event.target.value)}
            aria-invalid={invalid || undefined}
            aria-describedby={invalid ? "auth-feedback" : undefined}
            type="email"
            required
            autoComplete="email"
            maxLength={254}
          />
        </label>
      )}
      {mode !== "forgot" && (
        <PasswordField
          key={`password-${passwordRevision}`}
          name="password"
          label="Contraseña"
          login={mode === "login"}
          invalid={invalid}
        />
      )}
      {mode === "register" && (
        <PasswordField
          key={`confirmation-${passwordRevision}`}
          name="confirmPassword"
          label="Confirmar contraseña"
          invalid={invalid}
        />
      )}
      {mode === "register" && (legalVersions ? <>
        <label className="legal-consent"><input type="checkbox" name="acceptUserTerms" required /><span>He leído y acepto los <Link href="/legal/terminos" target="_blank" rel="noopener noreferrer">Términos de uso</Link></span></label>
        <label className="legal-consent"><input type="checkbox" name="acceptPrivacyPolicy" required /><span>Autorizo el tratamiento de mis datos conforme a la <Link href="/legal/privacidad" target="_blank" rel="noopener noreferrer">Política de Privacidad</Link></span></label>
      </> : <p role="status">El registro estará disponible cuando se publiquen los documentos legales requeridos.</p>)}
      <Action variant="primary" disabled={busy || !ready || (mode === "register" && !legalVersions)}>
        {busy
          ? "Un momento…"
          : {
              login: "Entrar",
              register: "Crear cuenta",
              forgot: "Enviar enlace",
              reset: "Guardar nueva contraseña",
            }[mode]}
      </Action>
      <p id="auth-feedback" role="status">
        {message}
      </p>
      <noscript>
        Activa JavaScript para iniciar sesión de forma segura.
      </noscript>
      {mode === "reset" && invalid && <Link href="/forgot-password">Solicitar un nuevo enlace</Link>}
      <AuthSecondaryNav items={mode === "login" ? [
        { href: `/register?returnTo=${encodeURIComponent(safeReturnTo(returnTo, "/profile"))}`, label: "Crear cuenta", icon: UserPlus },
        { href: "/forgot-password", label: "Olvidé mi contraseña", icon: KeyRound },
        { href: onboardingPath(returnTo), label: "Verificar mi correo", icon: MailCheck },
      ] : [{ href: `/login?returnTo=${encodeURIComponent(safeReturnTo(returnTo, "/profile"))}`, label: "Volver a entrar", icon: ArrowLeft }]} />
    </form>
  );
}
