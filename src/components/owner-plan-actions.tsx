"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Pause, Trash2 } from "lucide-react";
import { useDismissableMenu } from "./use-dismissable-menu";
import { Action } from "./action";

export function OwnerPlanActions({
  id,
  name,
  status,
}: {
  id: string;
  name: string;
  status: string;
}) {
  const router = useRouter();
  const menu = useRef<HTMLDetailsElement>(null);
  useDismissableMenu(menu);
  const dialog = useRef<HTMLDialogElement>(null);
  const [action, setAction] = useState<"PAUSED" | "DELETE">("PAUSED");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  function open(next: typeof action) {
    setAction(next);
    setError("");
    if (menu.current) menu.current.open = false;
    dialog.current?.showModal();
  }
  async function confirm() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/tours/${id}`, {
        method: action === "DELETE" ? "DELETE" : "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "DELETE" ? { confirmed: true } : { status: action },
        ),
      });
      const data = await response.json();
      if (!response.ok)
        throw Error(data.error || "No pudimos actualizar el plan.");
      dialog.current?.close();
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="owner-plan-actions">
      <Link className="button secondary" href={`/provider/experiences/${id}`}>
        Editar plan
      </Link>
      {status !== "DRAFT" && (
        <Link
          className="button secondary"
          href={`/provider/experiences/${id}/departures`}
        >
          Fechas y cupos
        </Link>
      )}
      <details
        ref={menu}
        className="owner-plan-menu"
        onKeyDown={(e) => {
          if (e.key === "Escape" && menu.current) {
            menu.current.open = false;
            menu.current.querySelector("summary")?.focus();
          }
        }}
        onBlur={(e) => {
          if (e.relatedTarget && !e.currentTarget.contains(e.relatedTarget))
            e.currentTarget.open = false;
        }}
      >
        <summary aria-label={`Acciones de ${name}`}>•••</summary>
        <div>
          {status === "PUBLISHED" && (
            <Action variant="text" type="button" onClick={() => open("PAUSED")}>
              <Pause size={16} />
              Pausar publicación
            </Action>
          )}
          <button
            className="owner-delete"
            type="button"
            onClick={() => open("DELETE")}
          >
            <Trash2 size={16} />
            Eliminar definitivamente
          </button>
        </div>
      </details>
      <dialog
        ref={dialog}
        className="polish-dialog"
        aria-labelledby={`confirm-${id}`}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() =>
          menu.current?.querySelector("summary")?.focus({ preventScroll: true })
        }
      >
        <h2 id={`confirm-${id}`}>
          {action === "DELETE"
            ? "¿Eliminar definitivamente este plan?"
            : "¿Pausar esta publicación?"}
        </h2>
        <p>
          <strong>{name}</strong>
        </p>
        <p>
          {action === "DELETE"
            ? "Esta acción no se puede deshacer. Solo se eliminará si no tiene historial asociado."
            : "El plan dejará de mostrarse en Mappindo. Puedes volver a publicarlo desde el editor."}
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="polish-dialog-actions">
          <Action
            type="button"
            variant="text"
            autoFocus
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Cancelar
          </Action>
          <Action
            type="button"
            variant={action === "DELETE" ? "destructive" : "text"}
            disabled={busy}
            onClick={confirm}
          >
            {busy
              ? "Guardando…"
              : action === "DELETE"
                ? "Eliminar definitivamente"
                : "Pausar publicación"}
          </Action>
        </div>
      </dialog>
    </div>
  );
}
