"use client";
import { Action } from "@/components/action";
import { Trash2 } from "lucide-react";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { AdminAlert } from "./admin-alert";
import styles from "@/app/admin/admin.module.css";
export function AdminDeletePlan({ id, name }: { id: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const heading = useId();
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [portal, setPortal] = useState<Element | null>(null);
  const [error, setError] = useState("");
  return (
    <>
      <hr />
      <button
        className={styles.planMenuItem}
        ref={trigger}
        type="button"
        data-tone="critical"
        onClick={(event) => {
          setError("");
          setPortal(
            event.currentTarget.closest(`.${styles.shell}`) ?? document.body,
          );
        }}
      >
        <Trash2 size={15} aria-hidden="true" />
        Eliminar definitivamente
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
                      method: "DELETE",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({
                        confirmed: data.get("confirmed") === "on",
                        reason: data.get("reason"),
                      }),
                    },
                  );
                  const result = await response.json();
                  if (!response.ok)
                    throw new Error(
                      result.error || "No se pudo eliminar el plan.",
                    );
                  dialog.current?.close();
                  router.replace("/admin?section=plans");
                  router.refresh();
                } catch (err) {
                  setError(
                    err instanceof Error
                      ? err.message
                      : "No se pudo eliminar el plan.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              <h2 id={heading}>¿Eliminar definitivamente este plan?</h2>
              <strong>{name}</strong>
              <AdminAlert tone="critical">
                Esta acción no se puede deshacer. Solo se eliminará si no tiene
                historial asociado.
              </AdminAlert>
              <label>
                Razón
                <textarea
                  name="reason"
                  required
                  minLength={5}
                  maxLength={2000}
                />
              </label>
              <label>
                <input name="confirmed" type="checkbox" required /> Confirmo que
                quiero eliminar definitivamente este plan.
              </label>
              {error && <AdminAlert tone="critical">{error}</AdminAlert>}
              <div className={styles.row}>
                <Action variant="text"
                  type="button"
                  disabled={busy}
                  onClick={() => dialog.current?.close()}
                >
                  Cancelar
                </Action>
                <Action variant="destructive" disabled={busy}>
                  {busy ? "Eliminando…" : "Eliminar definitivamente"}
                </Action>
              </div>
            </form>
          </dialog>,
          portal,
        )}
    </>
  );
}
