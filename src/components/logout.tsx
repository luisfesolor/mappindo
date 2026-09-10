"use client";
import { useRouter } from "next/navigation";
import { authClient } from "@/modules/auth/client";
import { useState } from "react";
import { LogOut } from "lucide-react";
export function Logout({
  onSuccess,
  showIcon = false,
}: { onSuccess?: () => void; showIcon?: boolean } = {}) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return (
    <>
      <button
        type="button"
        disabled={busy}
        className="secondary"
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const r = await authClient.signOut();
            if (r.error) throw Error();
            onSuccess?.();
            router.replace("/");
            router.refresh();
          } catch {
            setError("No pudimos cerrar la sesión. Inténtalo de nuevo.");
          } finally {
            setBusy(false);
          }
        }}
      >
        {showIcon && <LogOut size={18} aria-hidden="true" />}
        Salir
      </button>
      {error && <p role="status">{error}</p>}
    </>
  );
}
