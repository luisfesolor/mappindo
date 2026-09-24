"use client";
import { Action } from "@/components/action";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
export function CompleteBooking({ id, name }: { id: string; name: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [done, setDone] = useState(false);
  const router = useRouter();
  if (done) return <span role="status">Realizada</span>;
  return (
    <>
      <button
        className="secondary"
        ref={trigger}
        onClick={() => {
          setError("");
          dialog.current?.showModal();
        }}
      >
        Plan realizado
      </button>
      <dialog
        ref={dialog}
        className="polish-dialog"
        aria-labelledby={`complete-${id}`}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onClose={() => trigger.current?.focus()}
      >
        <h2 id={`complete-${id}`}>¿Marcar esta reserva como realizada?</h2>
        <p>
          <strong>{name}</strong>
        </p>
        <p>
          Confirmas que el viajero realizó el plan. Podrá dejar una reseña
          verificada.
        </p>
        {error && <p role="alert">{error}</p>}
        <div className="polish-dialog-actions">
          <button
            className="secondary"
            autoFocus
            disabled={busy}
            onClick={() => dialog.current?.close()}
          >
            Volver
          </button>
          <Action variant="primary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError("");
              try {
                const r = await fetch(`/api/bookings/${id}/complete`, {
                  method: "POST",
                });
                const data = await r.json();
                if (!r.ok) throw Error(data.error);
                dialog.current?.close();
                setDone(true);
                router.refresh();
              } catch (e) {
                setError(
                  e instanceof Error ? e.message : "Inténtalo de nuevo.",
                );
              } finally {
                setBusy(false);
              }
            }}
          >
            {busy ? "Guardando…" : "Plan realizado"}
          </Action>
        </div>
      </dialog>
    </>
  );
}
