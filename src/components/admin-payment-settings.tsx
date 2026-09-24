"use client";
import { Action } from "@/components/action";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { AdminAlert } from "./admin-alert";
import type { paymentCollectionState } from "@/modules/payments/collection-state";
export function AdminPaymentSettings({
  initial,
}: {
  initial: ReturnType<typeof paymentCollectionState>;
}) {
  const [enabled, setEnabled] = useState(initial.onlinePaymentsEnabled);
  const [saved, setSaved] = useState(initial.onlinePaymentsEnabled);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <section className="panel stack">
      <h2>Pagos</h2>
      <p>Reservas activas</p>
      <p>
        Cobros con Mappindo: <strong>Desactivados</strong>
      </p>
      <p>
        Integración de pagos: <strong>No configurada</strong>
      </p>
      <AdminAlert>
        Las reservas se confirman actualmente sin cobro online. Guardar la
        intención de activar cobros no habilita una pasarela.
      </AdminAlert>
      <form
        className="stack"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          setMessage("");
          try {
            const r = await fetch("/api/admin/settings/payments", {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ onlinePaymentsEnabled: enabled }),
            });
            const data = await r.json();
            if (!r.ok)
              throw Error(data.error || "No pudimos guardar la configuración.");
            setSaved(data.onlinePaymentsEnabled);
            setMessage("Configuración guardada. Los cobros siguen inactivos.");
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
        <label>
          <input
            type="checkbox"
            role="switch"
            checked={enabled}
            disabled={busy}
            onChange={(e) => setEnabled(e.target.checked)}
            aria-describedby="payments-help"
          />
          Permitir futuros cobros con Mappindo
        </label>
        <p id="payments-help">
          Preferencia guardada: {saved ? "activada" : "desactivada"}. Solo podrá
          producir cobros cuando exista una integración de pagos disponible.
          Desactivarla mantiene los cobros apagados.
        </p>
        {error && <p role="alert">{error}</p>}
        {message && <p role="status">{message}</p>}
        <div>
          <Action variant="primary" disabled={busy || enabled === saved}>
            {busy ? "Guardando…" : "Guardar configuración"}
          </Action>
        </div>
      </form>
    </section>
  );
}
