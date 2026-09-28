"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Action } from "./action";
import styles from "@/app/admin/admin.module.css";

export function AdminReportAction({ id }: { id: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  async function act(action: "RESOLVE" | "DISMISS") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(`/api/admin/reports/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No pudimos actualizar el reporte.");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No pudimos actualizar el reporte.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <div className={styles.row}>
        <Action type="button" variant="secondary" disabled={busy} onClick={() => act("RESOLVE")}>
          Marcar como resuelto
        </Action>
        <Action type="button" variant="text" disabled={busy} onClick={() => act("DISMISS")}>
          Descartar
        </Action>
      </div>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
