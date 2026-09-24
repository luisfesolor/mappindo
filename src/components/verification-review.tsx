"use client";
import { Action } from "@/components/action";
import { AdminAlert } from "./admin-alert";
import { useState } from "react";
export function VerificationReview({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  const [status, setStatus] = useState("REJECTED");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setBusy(true);
        setMessage("");
        const f = new FormData(e.currentTarget);
        try {
          const r = await fetch(`/api/admin/verifications/${id}`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              status: f.get("status"),
              note: f.get("note"),
              feedback: f.get("feedback"),
            }),
          });
          const data = await r.json();
          if (r.ok) window.location.reload();
          else
            setMessage(data.fields?.fieldErrors?.feedback?.[0] || data.error);
        } catch {
          setMessage("No pudimos guardar la revisión.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        Decisión
        <select
          name="status"
          value={status}
          onChange={(event) => setStatus(event.target.value)}
          disabled={busy}
        >
          <option value="REJECTED">Rechazar</option>
          <option value="APPROVED">Aprobar</option>
        </select>
      </label>
      <label>
        Nota interna
        <textarea name="note" required minLength={5} maxLength={2000} />
      </label>
      <label>
        {status === "REJECTED"
          ? "Razón del rechazo · obligatoria"
          : "Mensaje para el guía o anfitrión · opcional"}
        <textarea
          name="feedback"
          required={status === "REJECTED"}
          minLength={status === "REJECTED" ? 5 : undefined}
          maxLength={1000}
        />
        <small>
          Explica qué debe corregir. Este mensaje será visible en su perfil.
        </small>
      </label>
      <Action
        disabled={busy}
        variant={status === "REJECTED" ? "destructive" : "primary"}
      >
        {busy
          ? "Guardando…"
          : status === "APPROVED"
            ? "Aprobar verificación"
            : "Rechazar verificación"}
      </Action>
      {message && <AdminAlert tone="critical">{message}</AdminAlert>}
    </form>
  );
}
