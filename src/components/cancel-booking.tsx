"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./booking.module.css";
import { Action } from "./action";
export function CancelBooking({ id, name }: { id: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [cancelled, setCancelled] = useState(false);
  if (cancelled)
    return <p role="status">Reserva cancelada. Tus cupos se han liberado.</p>;
  return (
    <div className={styles.actions}>
      <Action
        type="button"
        variant="destructive-quiet"
        ref={trigger}
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        Cancelar reserva
      </Action>
      <dialog
        ref={dialog}
        className="polish-dialog"
        aria-labelledby="cancel-booking-title"
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => trigger.current?.focus()}
      >
        <h2 id="cancel-booking-title">¿Cancelar esta reserva?</h2>
        <p>
          <strong>{name}</strong>
        </p>
        <p>
          Cancelarás tu reserva y los cupos volverán a estar disponibles para
          otros viajeros.
        </p>
        {error && (
          <p role="alert" className={styles.error}>
            {error}
          </p>
        )}
        <div className="polish-dialog-actions">
          <button
            className="secondary"
            autoFocus
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Conservar reserva
          </button>
          <Action
            type="button"
            variant="destructive-quiet"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const r = await fetch(`/api/bookings/${id}/cancel`, {
                  method: "POST",
                });
                const data = await r.json();
                if (!r.ok)
                  throw Error(data.error || "No pudimos cancelar la reserva.");
                dialog.current?.close();
                setCancelled(true);
                router.refresh();
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : "Inténtalo de nuevo.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Cancelando…" : "Cancelar reserva"}
          </Action>
        </div>
      </dialog>
    </div>
  );
}
