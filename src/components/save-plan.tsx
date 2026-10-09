"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { safeReturnTo } from "@/modules/auth/return-to";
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
  const label = saved ? "Quitar de guardados" : "Guardar este plan";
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
        aria-label={`${prominent || inline || saved ? label : "Guardar plan"}: ${name}`}
        aria-pressed={saved}
        disabled={busy}
        onClick={async () => {
          if (!authenticated) {
            router.push(
              `/login?returnTo=${encodeURIComponent(safeReturnTo(window.location.pathname + window.location.search + window.location.hash))}`,
            );
            return;
          }
          setBusy(true);
          setMessage("");
          try {
            const r = await fetch(`/api/saved/${id}`, {
              method: saved ? "DELETE" : "PUT",
            });
            const data = await r.json();
            if (r.status === 401) {
              router.push(
                `/login?returnTo=${encodeURIComponent(safeReturnTo(window.location.pathname + window.location.search + window.location.hash))}`,
              );
              return;
            }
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
        {(prominent || inline) && label}
      </button>
      {message && (
        <div className="save-feedback" role="status">
          {message}
        </div>
      )}
    </div>
  );
}
