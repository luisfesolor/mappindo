"use client";
import { useState } from "react";
export function VerificationReview({ id }: { id: string }) {
  const [message, setMessage] = useState("");
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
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
          else setMessage(data.error);
        } catch {
          setMessage("No pudimos guardar la revisión.");
        }
      }}
    >
      <label>
        Decisión
        <select name="status">
          <option value="REJECTED">Rechazar</option>
          <option value="APPROVED">Aprobar</option>
        </select>
      </label>
      <label>
        Nota interna
        <textarea name="note" required minLength={5} maxLength={2000} />
      </label>
      <label>
        Mensaje para el guía o anfitrión · opcional
        <textarea name="feedback" maxLength={1000} />
        <small>
          Explica qué debe corregir. Este mensaje será visible en su perfil.
        </small>
      </label>
      <button>Registrar revisión</button>
      <p role="status">{message}</p>
    </form>
  );
}
