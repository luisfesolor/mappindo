"use client";
import { useState } from "react";
export function StatusButton({
  id,
  status,
}: {
  id: string;
  status: "PUBLISHED" | "PAUSED";
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <button
        className={status === "PAUSED" ? "secondary" : undefined}
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            const r = await fetch(`/api/tours/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ status }),
            });
            const result = await r.json();
            if (!r.ok) setMessage(result.error);
            else window.location.reload();
          } catch {
            setMessage("No pudimos guardar el cambio.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {status === "PUBLISHED" ? "Publicar plan" : "Pausar publicación"}
      </button>
      <p role="status">{message}</p>
    </div>
  );
}
