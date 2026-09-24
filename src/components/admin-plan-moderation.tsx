"use client";
import { Action } from "@/components/action";
import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { Pause, RotateCcw } from "lucide-react";
import { AdminAlert } from "./admin-alert";
import styles from "@/app/admin/admin.module.css";
export function AdminPlanModeration({
  id,
  action,
}: {
  id: string;
  action: "PAUSE" | "REPUBLISH";
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [portal, setPortal] = useState<Element | null>(null);
  const [error, setError] = useState("");
  const label = action === "PAUSE" ? "Retirar plan" : "Levantar bloqueo";
  const Icon = action === "PAUSE" ? Pause : RotateCcw;
  return (
    <>
      <button
        ref={trigger}
        type="button"
        className={styles.planMenuItem}
        onClick={(event) => {
          setError("");
          setPortal(
            event.currentTarget.closest(`.${styles.shell}`) ?? document.body,
          );
        }}
      >
        <Icon size={15} aria-hidden="true" />
        {label}
      </button>
      {portal &&
        createPortal(
          <dialog
            ref={(node) => {
              dialog.current = node;
              if (node && !node.open) node.showModal();
            }}
            className={styles.stateDialog}
            aria-labelledby={heading}
            onKeyDown={(e) => e.stopPropagation()}
            onCancel={(e) => {
              if (busy) e.preventDefault();
            }}
            onClose={() => {
              setPortal(null);
              (
                trigger.current?.closest("details")?.querySelector("summary") ??
                trigger.current
              )?.focus();
            }}
          >
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                if (busy) return;
                const data = new FormData(e.currentTarget);
                setBusy(true);
                setError("");
                try {
                  const response = await fetch(
                    `/api/admin/plans/${encodeURIComponent(id)}`,
                    {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        action,
                        reason:
                          action === "PAUSE"
                            ? data.get("reason")
                            : "Bloqueo levantado por administrador",
                      }),
                    },
                  );
                  const result = await response.json();
                  if (!response.ok)
                    throw new Error(result.error || "No se pudo guardar.");
                  dialog.current?.close();
                  router.refresh();
                } catch (err) {
                  setError(
                    err instanceof Error ? err.message : "No se pudo guardar.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <h2 id={heading}>¿{label}?</h2>
              <p>
                {action === "PAUSE"
                  ? "El plan dejará de ser público. Sus datos se conservarán."
                  : "Podrá volver a publicarse cuando cumpla los requisitos. No se publicará automáticamente."}
              </p>
              {action === "PAUSE" && (
                <label>
                  Razón
                  <textarea
                    name="reason"
                    required
                    minLength={5}
                    maxLength={2000}
                  />
                </label>
              )}
              {error && <AdminAlert tone="critical">{error}</AdminAlert>}
              <div className={styles.row}>
                <Action variant="text"
                  type="button"
                  disabled={busy}
                  onClick={() => dialog.current?.close()}
                >
                  Cancelar
                </Action>
                <Action variant={action === "PAUSE" ? "text" : "primary"} disabled={busy}>{busy ? "Guardando…" : label}</Action>
              </div>
            </form>
          </dialog>,
          portal,
        )}
    </>
  );
}
