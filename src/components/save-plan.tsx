"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Heart } from "lucide-react";
export function SavePlan({
  id,
  name,
  initialSaved,
  authenticated,
  prominent = false,
  inline = false,
}: {
  id: string;
  name: string;
  initialSaved: boolean;
  authenticated: boolean;
  prominent?: boolean;
  inline?: boolean;
}) {
  const [saved, setSaved] = useState(initialSaved),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  return (
    <div
      className={
        prominent || inline ? "save-plan save-plan-prominent" : "save-plan"
      }
    >
      <button
        className={
          inline ? "secondary" : prominent ? "save-primary" : "save-placeholder"
        }
        aria-label={`${saved ? "Quitar de guardados" : "Guardar plan"}: ${name}`}
        aria-pressed={saved}
        disabled={busy}
        onClick={async () => {
          if (!authenticated) {
            setMessage("Inicia sesión para guardar este plan.");
            return;
          }
          setBusy(true);
          setMessage("");
          try {
            const r = await fetch(`/api/saved/${id}`, {
              method: saved ? "DELETE" : "PUT",
            });
            const data = await r.json();
            if (!r.ok) throw Error(data.error);
            setSaved(data.saved);
            router.refresh();
          } catch (e) {
            setMessage(
              e instanceof Error ? e.message : "No pudimos guardar el plan.",
            );
          } finally {
            setBusy(false);
          }
        }}
      >
        <Heart size={20} fill={saved ? "currentColor" : "none"} />
        {(prominent || inline) &&
          (saved ? "Quitar de guardados" : "Guardar este plan")}
      </button>
      {message && (
        <div className="save-feedback" role="status">
          {message}
          {!authenticated && (
            <Link href="/login?returnTo=%2Fsaved">Entrar</Link>
          )}
        </div>
      )}
    </div>
  );
}
