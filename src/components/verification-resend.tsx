"use client";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Action } from "./action";
import { authClient } from "@/modules/auth/client";
import { verificationCallback, VERIFICATION_COOLDOWN_SECONDS } from "@/modules/auth/onboarding";
const subscribe = () => () => {};

export function VerificationResend({ returnTo }: { returnTo: string }) {
  const ready = useSyncExternalStore(subscribe, () => true, () => false);
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [remaining, setRemaining] = useState(0);
  const [message, setMessage] = useState("");
  const coolingDown = remaining > 0;
  useEffect(() => {
    if (!coolingDown) return;
    const timer = window.setInterval(() => setRemaining(value => Math.max(0, value - 1)), 1000);
    return () => window.clearInterval(timer);
  }, [coolingDown]);
  return <form method="post" className="stack auth-form" onSubmit={async event => {
    event.preventDefault();
    if (submitting.current || remaining) return;
    const email = String(new FormData(event.currentTarget).get("email") ?? "").trim();
    submitting.current = true;
    setBusy(true);
    setMessage("");
    try {
      const result = await authClient.sendVerificationEmail({ email, callbackURL: verificationCallback(returnTo) });
      setRemaining(VERIFICATION_COOLDOWN_SECONDS);
      setMessage(result.error
        ? "No pudimos procesar la solicitud. Espera un minuto y vuelve a intentarlo."
        : "Si ese correo tiene una cuenta pendiente de verificar, recibirá un nuevo enlace. Revisa también la carpeta de spam.");
    } catch {
      setMessage("No pudimos conectar. Revisa tu conexión y vuelve a intentarlo.");
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }}>
    <label>Correo electrónico
      <input type="email" name="email" required maxLength={254} autoComplete="email" />
    </label>
    <Action variant="primary" disabled={!ready || busy || coolingDown}>
      {busy ? "Enviando…" : coolingDown ? `Reenviar en ${remaining} s` : "Reenviar enlace"}
    </Action>
    <p role="status">{message}</p>
    <noscript>Activa JavaScript para solicitar el enlace de forma segura.</noscript>
  </form>;
}
