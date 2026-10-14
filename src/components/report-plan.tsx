"use client";

import { useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Flag } from "lucide-react";
import { Action } from "./action";
import { useDialogBackdrop } from "./dialog-backdrop";
import { loginPath } from "@/modules/auth/return-to";
import { reportInput, reportReasons } from "@/modules/reports/domain";

type Reason = (typeof reportReasons)[number][0];

export function ReportPlan({ id, planPath, authenticated }: { id: string; planPath: string; authenticated: boolean }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const titleId = useId();
  const detailsId = useId();
  const router = useRouter();
  const [reason, setReason] = useState<Reason | "">("");
  const [details, setDetails] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const backdrop = useDialogBackdrop(busy, () => dialog.current?.close());

  return (
    <div>
      <Action
        ref={trigger}
        variant="text"
        type="button"
        onClick={() => {
          if (!authenticated) {
            router.push(loginPath(planPath));
            return;
          }
          setError("");
          setSent(false);
          dialog.current?.showModal();
        }}
      >
        <Flag size={16} aria-hidden="true" />
        Reportar este plan
      </Action>
      {sent && <p role="status">Recibimos tu reporte. Lo revisaremos.</p>}
      <dialog
        {...backdrop}
        ref={dialog}
        className="polish-dialog"
        aria-labelledby={titleId}
        onCancel={(event) => { if (busy) event.preventDefault(); }}
        onClose={() => trigger.current?.focus({ preventScroll: true })}
      >
        <form
          className="stack"
          onSubmit={async (event) => {
            event.preventDefault();
            if (busy) return;
            setError("");
            const parsed = reportInput.safeParse({ reason, details });
            if (!parsed.success) {
              setError("Elige un motivo y escribe entre 10 y 2000 caracteres.");
              return;
            }
            setBusy(true);
            try {
              const response = await fetch(`/api/tours/${encodeURIComponent(id)}/reports`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(parsed.data),
              });
              const result = await response.json();
              if (response.status === 401) {
                dialog.current?.close();
                router.push(loginPath(planPath));
                return;
              }
              if (!response.ok) throw new Error(result.error || "No pudimos enviar el reporte.");
              setSent(true);
              dialog.current?.close();
            } catch (cause) {
              setError(cause instanceof Error ? cause.message : "No pudimos enviar el reporte.");
            } finally {
              setBusy(false);
            }
          }}
        >
          <h2 id={titleId}>Reportar este plan</h2>
          <fieldset className="report-reasons" disabled={busy}>
            <legend>Motivo</legend>
            {reportReasons.map(([value, label]) => (
              <label className="inline" key={value}>
                <input
                  type="radio"
                  name="reason"
                  value={value}
                  checked={reason === value}
                  onChange={() => setReason(value)}
                  required
                />
                {label}
              </label>
            ))}
          </fieldset>
          <label htmlFor={detailsId}>Cuéntanos qué ocurrió</label>
          <textarea
            id={detailsId}
            value={details}
            onChange={(event) => setDetails(event.target.value)}
            minLength={10}
            maxLength={2000}
            required
            disabled={busy}
            rows={5}
          />
          <small>{details.length}/2000 · Mínimo 10 caracteres.</small>
          {error && <p role="alert">{error}</p>}
          <div className="polish-dialog-actions">
            <Action variant="text" type="button" autoFocus disabled={busy} onClick={() => dialog.current?.close()}>
              Cancelar
            </Action>
            <Action disabled={busy}>{busy ? "Enviando…" : "Enviar reporte"}</Action>
          </div>
        </form>
      </dialog>
    </div>
  );
}
