"use client";
import { Action } from "@/components/action";
import { useRouter } from "next/navigation";
import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { PasswordField } from "./password-field";
import { authClient } from "@/modules/auth/client";
import { safeReturnTo } from "@/modules/auth/return-to";
const subscribe = () => () => {};
export function AuthForm({
  mode,
  token,
  returnTo = "/",
}: {
  mode: "login" | "register" | "forgot" | "reset";
  token?: string;
  returnTo?: string;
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
  return (
    <form
      method="post"
      className="stack"
      onInput={() => setInvalid(false)}
      onSubmit={async (e) => {
        e.preventDefault();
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
                    callbackURL: "/login",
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
                : "No pudimos completar la solicitud. Revisa los datos o inténtalo más tarde.",
            );
          } else if (mode === "login") {
            router.replace(safeReturnTo(returnTo));
            router.refresh();
          } else
            setMessage(
              mode === "register"
                ? "Revisa tu correo para verificar la cuenta."
                : mode === "forgot"
                  ? "Si la cuenta existe, recibirás un correo para recuperar el acceso."
                  : "Contraseña actualizada. Ya puedes entrar.",
            );
        } catch {
          setMessage("No pudimos conectar. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
        }
      }}
    >
      {mode === "register" && (
        <label>
          Tu nombre
          <input
            name="name"
            required
            minLength={2}
            maxLength={80}
            autoComplete="name"
          />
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
          name="password"
          label="Contraseña"
          login={mode === "login"}
          invalid={invalid}
        />
      )}
      {mode === "register" && (
        <PasswordField
          name="confirmPassword"
          label="Confirmar contraseña"
          invalid={invalid}
        />
      )}
      <Action variant="primary" disabled={busy || !ready}>
        {busy
          ? "Un momento…"
          : {
              login: "Entrar",
              register: "Crear cuenta",
              forgot: "Enviar enlace",
              reset: "Guardar contraseña",
            }[mode]}
      </Action>
      <p id="auth-feedback" role="status">
        {message}
      </p>
      <noscript>
        Activa JavaScript para iniciar sesión de forma segura.
      </noscript>
      <Link href={mode === "login" ? "/register" : "/login"}>
        {mode === "login" ? "Crear una cuenta" : "Volver a entrar"}
      </Link>
      {mode === "login" && (
        <Link href="/forgot-password">Olvidé mi contraseña</Link>
      )}
    </form>
  );
}
