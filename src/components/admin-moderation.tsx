"use client";
import { Action } from "@/components/action";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminAlert } from "./admin-alert";
export function AdminModeration({
  target,
  id,
  action,
}: {
  target: "plans" | "users";
  id: string;
  action: "PAUSE" | "SUSPEND" | "REACTIVATE";
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [success, setSuccess] = useState(false);
  const router = useRouter();
  const label =
    action === "PAUSE"
      ? "Retirar plan"
      : action === "SUSPEND"
        ? "Suspender"
        : "Reactivar";
  return (
    <div>
      {!open ? (
        <Action
          type="button"
          onClick={() => {
            setOpen(true);
            setMessage("");
          }}
          variant={action === "REACTIVATE" ? "secondary" : "destructive"}
        >
          {label}
        </Action>
      ) : (
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            const data = new FormData(event.currentTarget);
            setBusy(true);
            setMessage("");
            setSuccess(false);
            try {
              const response = await fetch(
                `/api/admin/${target}/${encodeURIComponent(id)}`,
                {
                  method: "POST",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ action, reason: data.get("reason") }),
                },
              );
              const result = await response.json();
              if (!response.ok)
                throw new Error(result.error || "No se pudo guardar.");
              setSuccess(true);
              setMessage("Cambio guardado y registrado.");
              setOpen(false);
              router.refresh();
            } catch (error) {
              setMessage(
                error instanceof Error ? error.message : "No se pudo guardar.",
              );
            } finally {
              setBusy(false);
            }
          }}
        >
          <AdminAlert tone="warning">
            {action === "PAUSE"
              ? "El plan dejará de estar publicado. Sus datos se conservarán."
              : action === "SUSPEND"
                ? "La suspensión es indefinida. Se cerrarán las sesiones actuales; los datos y roles se conservarán."
                : "La cuenta volverá a estar activa con sus roles actuales."}
          </AdminAlert>
          <label>
            Razón
            <textarea name="reason" required minLength={5} maxLength={2000} />
          </label>
          <label>
            <input type="checkbox" required /> Confirmo esta acción
          </label>
          <div>
            <Action variant={action === "REACTIVATE" ? "primary" : "destructive"} disabled={busy}>
              {busy ? "Guardando…" : `Confirmar: ${label}`}
            </Action>{" "}
            <Action variant="text"
              type="button"
              disabled={busy}
              onClick={() => setOpen(false)}
            >
              Cancelar
            </Action>
          </div>
        </form>
      )}
      {message && (
        <AdminAlert tone={success ? "success" : "critical"}>
          {message}
        </AdminAlert>
      )}
    </div>
  );
}
