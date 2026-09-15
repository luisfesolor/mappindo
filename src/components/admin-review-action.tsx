"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
export function AdminReviewAction({
  id,
  status,
}: {
  id: string;
  status: string;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const router = useRouter();
  return (
    <div>
      <button
        className="secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const r = await fetch(`/api/admin/reviews/${id}`, {
              method: "PATCH",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                status: status === "VISIBLE" ? "HIDDEN" : "VISIBLE",
              }),
            });
            const data = await r.json();
            if (!r.ok) throw Error(data.error);
            router.refresh();
          } catch (e) {
            setError(e instanceof Error ? e.message : "Inténtalo de nuevo.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? "Guardando…" : status === "VISIBLE" ? "Ocultar" : "Restaurar"}
      </button>
      {error && <p role="alert">{error}</p>}
    </div>
  );
}
