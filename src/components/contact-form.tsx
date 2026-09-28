"use client";

import { useState } from "react";
import { Action } from "./action";
import { contactInput, contactReasons } from "@/modules/contact/domain";
import { MappindoSelect } from "./mappindo-select";

export function ContactForm() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [reason, setReason] = useState("");
  return (
    <form
      className="contact-form"
      onSubmit={async (event) => {
        event.preventDefault();
        if (busy) return;
        setError("");
        setSent(false);
        const form = event.currentTarget;
        const data = new FormData(form);
        const parsed = contactInput.safeParse({
          name: data.get("name"),
          email: data.get("email"),
          reason: data.get("reason"),
          message: data.get("message"),
        });
        if (!parsed.success) {
          setError("Revisa los campos del formulario.");
          return;
        }
        setBusy(true);
        try {
          const response = await fetch("/api/contacto", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(parsed.data),
          });
          const result = await response.json();
          if (!response.ok) throw new Error(result.error || "No pudimos enviar el mensaje.");
          form.reset();
          setReason("");
          setSent(true);
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : "No pudimos enviar el mensaje.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2>Escríbenos</h2>
      <label>Nombre<input name="name" autoComplete="name" minLength={2} maxLength={100} required disabled={busy} /></label>
      <label>Correo electrónico<input name="email" type="email" autoComplete="email" maxLength={254} required disabled={busy} /></label>
      <MappindoSelect label="Motivo" name="reason" value={reason} onValueChange={setReason} required disabled={busy} placeholder="Selecciona un motivo" options={contactReasons.map(([value, label]) => ({ value, label }))} />
      <label>Mensaje<textarea name="message" rows={6} minLength={10} maxLength={4000} required disabled={busy} /></label>
      {error && <p role="alert">{error}</p>}
      {sent && <p role="status">Recibimos tu mensaje.</p>}
      <Action disabled={busy}>{busy ? "Enviando…" : "Enviar mensaje"}</Action>
    </form>
  );
}
