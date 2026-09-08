"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { authClient } from "@/modules/auth/client";
export function AuthForm({
  mode,
  token,
}: {
  mode: "login" | "register" | "forgot" | "reset";
  token?: string;
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        const f = new FormData(e.currentTarget);
        const email = String(f.get("email") ?? "");
        const password = String(f.get("password") ?? "");
        try {
          const result =
            mode === "register"
              ? await authClient.signUp.email({
                  name: String(f.get("name")),
                  email,
                  password,
                  callbackURL: "/login",
                })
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
          if (result.error)
            setMessage(
              mode === "login"
                ? "No pudimos iniciar sesión. Revisa tus datos y verifica tu correo."
                : "No pudimos completar la solicitud. Revisa los datos o inténtalo más tarde.",
            );
          else if (mode === "login") router.push("/provider");
          else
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
            type="email"
            required
            autoComplete="email"
            maxLength={254}
          />
        </label>
      )}
      {mode !== "forgot" && (
        <label>
          Contraseña
          <input
            name="password"
            type="password"
            required
            minLength={12}
            maxLength={128}
            autoComplete={
              mode === "login" ? "current-password" : "new-password"
            }
          />
          <small>Al menos 12 caracteres.</small>
        </label>
      )}
      <button disabled={busy}>
        {busy
          ? "Un momento…"
          : {
              login: "Entrar",
              register: "Crear cuenta",
              forgot: "Enviar enlace",
              reset: "Guardar contraseña",
            }[mode]}
      </button>
      <p role="status">{message}</p>
      <Link href={mode === "login" ? "/register" : "/login"}>
        {mode === "login" ? "Crear una cuenta" : "Volver a entrar"}
      </Link>
      {mode === "login" && (
        <Link href="/forgot-password">Olvidé mi contraseña</Link>
      )}
    </form>
  );
}
