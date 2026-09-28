"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Action } from "./action";
import { AdminAlert } from "./admin-alert";
import type { OperationSettings } from "@/modules/platform/operations";
import styles from "@/app/admin/admin.module.css";

const fields = [
  ["registrationsEnabled", "Nuevos registros", "Se pausará la creación de cuentas nuevas."],
  ["providerPublishingEnabled", "Publicación de planes", "Se pausará la publicación de nuevos planes."],
  ["bookingsEnabled", "Nuevas reservas", "Se pausará la creación de nuevas reservas."],
  ["localHostOnboardingEnabled", "Anfitriones locales", "Se pausarán las nuevas altas de anfitriones locales."],
  ["professionalGuideOnboardingEnabled", "Guías profesionales", "Se pausarán las nuevas altas de guías profesionales."],
] as const;
export function AdminOperations({ initial }: { initial: OperationSettings }) {
  const [value, setValue] = useState(initial);
  const [saved, setSaved] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const router = useRouter();
  const paused = fields.filter(([key]) => saved[key] && !value[key]);
  const changed = fields.some(([key]) => saved[key] !== value[key]);
  async function save() {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/settings/operations", {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ expected: saved, next: value }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No pudimos guardar la configuración.");
      setSaved(result);
      setMessage("Configuración guardada.");
      dialog.current?.close();
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos guardar la configuración.");
    } finally {
      setBusy(false);
    }
  }
  const controls = (items: readonly (typeof fields)[number][]) => items.map(([key, label]) => (
    <label key={key}>
      <input type="checkbox" role="switch" checked={value[key]} disabled={busy}
        onChange={(event) => setValue((current) => ({ ...current, [key]: event.target.checked }))} />
      {label} · <strong>{value[key] ? "ACTIVO" : "PAUSADO"}</strong>
    </label>
  ));
  return (
    <section className="panel stack">
      <h2>Operación</h2>
      <p>Estos controles afectan únicamente nuevas operaciones. Los datos y reservas existentes se conservan.</p>
      <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        if (paused.length) dialog.current?.showModal();
        else void save();
      }}>
        <fieldset className="stack"><legend>Operaciones principales</legend>{controls(fields.slice(0, 3))}</fieldset>
        <fieldset className="stack"><legend>Nuevas altas de creadores</legend>{controls(fields.slice(3))}</fieldset>
        {error && <AdminAlert tone="critical">{error}</AdminAlert>}
        {message && <p role="status">{message}</p>}
        <div><Action variant="primary" disabled={busy || !changed}>Guardar configuración</Action></div>
      </form>
      <dialog ref={dialog} className={styles.stateDialog} aria-labelledby="operations-confirm-title">
        <div className="stack">
          <h2 id="operations-confirm-title">Confirmar pausa</h2>
          <p>Se pausarán estas operaciones nuevas:</p>
          <ul>{paused.map(([key, , description]) => <li key={key}>{description}</li>)}</ul>
          {error && <AdminAlert tone="critical">{error}</AdminAlert>}
          <div className={styles.row}>
            <Action type="button" variant="text" disabled={busy} onClick={() => dialog.current?.close()}>Cancelar</Action>
            <Action type="button" variant="primary" disabled={busy} onClick={() => void save()}>{busy ? "Guardando…" : "Confirmar y guardar"}</Action>
          </div>
        </div>
      </dialog>
    </section>
  );
}
