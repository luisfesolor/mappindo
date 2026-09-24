"use client";
import { useState } from "react";
import { Action } from "./action";
export function ProviderTermsPrompt({ versionId, onAccept, onCancel }: { versionId: string; onAccept: (versionId: string) => Promise<void>; onCancel: () => void }) {
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  return <section role="dialog" aria-modal="false" aria-labelledby="provider-terms-title" className="polish-dialog" style={{ display: "grid", gap: 16, maxWidth: 640 }}>
    <h2 id="provider-terms-title">Términos para guías y anfitriones</h2>
    <p>Lee la versión vigente antes de publicar tu plan.</p>
    <iframe title="Términos vigentes para guías y anfitriones" src="/legal/proveedores" style={{ width: "100%", height: "min(42vh, 360px)", border: "1px solid currentColor", borderRadius: 8 }} />
    <a href="/legal/proveedores" target="_blank" rel="noreferrer">Abrir documento en otra pestaña</a>
    <label><input type="checkbox" checked={accepted} onChange={(e) => setAccepted(e.target.checked)} /> He leído y acepto los términos vigentes para guías y anfitriones.</label>
    {error && <p role="alert">{error}</p>}
    <div className="polish-dialog-actions">
      <Action variant="text" onClick={onCancel} disabled={busy}>Cancelar</Action>
      <Action variant="primary" disabled={!accepted || busy} onClick={async () => { setBusy(true); setError(""); try { await onAccept(versionId); } catch (e) { setError(e instanceof Error ? e.message : "Inténtalo de nuevo."); } finally { setBusy(false); } }}>Aceptar y publicar</Action>
    </div>
  </section>;
}
