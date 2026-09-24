"use client";
import { Action } from "./action";
import { useState } from "react";
import { ProviderTermsPrompt } from "./provider-terms-prompt";
export function StatusButton({
  id,
  status,
}: {
  id: string;
  status: "PUBLISHED" | "PAUSED";
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [termsId, setTermsId] = useState("");
  async function submit(versionId?: string) {
    setBusy(true); setMessage("");
    try {
      const r = await fetch(`/api/tours/${id}`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status, ...(versionId ? { providerTermsVersionId: versionId, acceptProviderTerms: true } : {}) }),
      });
      const result = await r.json();
      if (result.providerTermsVersionId) setTermsId(result.providerTermsVersionId);
      else if (!r.ok) throw Error(result.error);
      else window.location.reload();
    } catch (error) { setMessage(error instanceof Error ? error.message : "No pudimos guardar el cambio."); }
    finally { setBusy(false); }
  }
  return (
    <div>
      <Action
        variant="text"
        disabled={busy}
        onClick={() => submit()}
      >
        {status === "PUBLISHED" ? "Reanudar publicación" : "Pausar publicación"}
      </Action>
      <p role="status">{message}</p>
      {termsId && <ProviderTermsPrompt versionId={termsId} onAccept={submit} onCancel={() => setTermsId("")} />}
    </div>
  );
}
