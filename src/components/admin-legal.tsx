"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Action } from "./action";
import { LegalArticle } from "./legal-article";
import { legalDocuments, pendingFields, type LegalKey } from "@/modules/legal/constants";
import styles from "./admin-legal.module.css";

type Version = { id: string; status: "DRAFT" | "PUBLISHED" | "ARCHIVED"; title: string; revisionLabel: string; publicVersion: string | null; effectiveAt: Date | null; publishedAt: Date | null; body: string };
type Group = { key: LegalKey; versions: Version[] };
export function AdminLegal({ groups }: { groups: Group[] }) {
  const router = useRouter();
  const [key, setKey] = useState<LegalKey>(groups[0].key);
  const group = groups.find((item) => item.key === key)!;
  const [selectedId, setSelectedId] = useState("");
  const selected = group.versions.find((v) => v.id === selectedId) ?? group.versions.find((v) => v.status === "DRAFT") ?? group.versions[0];
  const [edit, setEdit] = useState<Version | null>(null);
  const draft = edit?.id === selected?.id ? edit : selected;
  const [preview, setPreview] = useState(false);
  const [confirmPending, setConfirmPending] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  async function send(body: object) {
    setBusy(true); setMessage("");
    try {
      const response = await fetch("/api/admin/legal", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "No pudimos guardar el documento.");
      setEdit(null); setPreview(false); setConfirmPending(false); setSelectedId(result.id);
      setMessage(result.status === "PUBLISHED" ? "Versión publicada." : "Borrador guardado.");
      router.refresh();
    } catch (error) { setMessage(error instanceof Error ? error.message : "Inténtalo de nuevo."); }
    finally { setBusy(false); }
  }
  const current = group.versions.find((v) => v.status === "PUBLISHED");
  const activeDraft = group.versions.find((v) => v.status === "DRAFT");
  return <div className={styles.shell}>
    <div className={styles.grid}>
      {groups.map((item) => <button key={item.key} type="button" className={styles.card} aria-pressed={key === item.key} onClick={() => { setKey(item.key); setSelectedId(""); setEdit(null); setPreview(false); setMessage(""); }}>
        <strong>{legalDocuments[item.key].label}</strong>
        <span>Publicada: {item.versions.find((v) => v.status === "PUBLISHED")?.publicVersion ?? "ninguna"}</span>
        <span>Borrador: {item.versions.find((v) => v.status === "DRAFT")?.revisionLabel ?? "ninguno"}</span>
      </button>)}
    </div>
    <section className={styles.panel}>
      <h2>{legalDocuments[key].label}</h2>
      <p>Vigente: {current?.publicVersion ?? "ninguna"} · Fecha efectiva: {current?.effectiveAt ? new Date(current.effectiveAt).toLocaleDateString("es-CO", { timeZone: "UTC" }) : "pendiente"} · Publicada: {current?.publishedAt ? new Date(current.publishedAt).toLocaleDateString("es-CO") : "no"}</p>
      <label>Versiones
        <select value={selected?.id ?? ""} onChange={(e) => { setSelectedId(e.target.value); setEdit(null); setPreview(false); }}>
          {group.versions.map((v) => <option value={v.id} key={v.id}>{v.status} · {v.revisionLabel || "Sin revisión"} · {v.publicVersion || "Sin versión pública"}</option>)}
        </select>
      </label>
      {!activeDraft && current && <Action variant="secondary" disabled={busy} onClick={() => send({ action: "create", key })}>Crear versión desde la vigente</Action>}
      {draft && <>
        {draft.status === "DRAFT" && <div className={styles.actions}>
          <Action variant="secondary" onClick={() => setPreview(!preview)}>{preview ? "Editar borrador" : "Previsualizar"}</Action>
        </div>}
        {preview || draft.status !== "DRAFT" ? <LegalArticle version={draft} preview={draft.status === "DRAFT"} /> : <div className={styles.editor}>
          <label>Título<input value={draft.title} onChange={(e) => setEdit({ ...draft, title: e.target.value })} /></label>
          <label>Revisión interna<input value={draft.revisionLabel} onChange={(e) => setEdit({ ...draft, revisionLabel: e.target.value })} /></label>
          <label>Versión pública<input value={draft.publicVersion ?? ""} onChange={(e) => setEdit({ ...draft, publicVersion: e.target.value || null })} /></label>
          <label>Fecha efectiva<input type="date" value={draft.effectiveAt ? new Date(draft.effectiveAt).toISOString().slice(0, 10) : ""} onChange={(e) => setEdit({ ...draft, effectiveAt: e.target.value ? new Date(`${e.target.value}T00:00:00Z`) : null })} /></label>
          <label>Contenido estructurado<textarea rows={20} value={draft.body} onChange={(e) => setEdit({ ...draft, body: e.target.value })} /></label>
          <Action variant="primary" disabled={busy || !edit} onClick={() => send({ action: "save", id: draft.id, title: draft.title, revisionLabel: draft.revisionLabel, publicVersion: draft.publicVersion, effectiveAt: draft.effectiveAt ? new Date(draft.effectiveAt).toISOString().slice(0, 10) : null, body: draft.body })}>Guardar borrador</Action>
        </div>}
        {draft.status === "DRAFT" && <div className={styles.publish}>
          {!!pendingFields(draft.body).length && <><p role="alert">Este documento contiene campos pendientes ({pendingFields(draft.body).length}).</p><label className={styles.check}><input type="checkbox" checked={confirmPending} onChange={(e) => setConfirmPending(e.target.checked)} />Confirmo que deseo publicarlo con campos pendientes.</label></>}
          <Action variant="primary" disabled={busy || !!edit || (!!pendingFields(draft.body).length && !confirmPending)} onClick={() => send({ action: "publish", id: draft.id, confirmPendingFields: confirmPending })}>Publicar borrador</Action>
        </div>}
      </>}
      {!selected && <p>Aún no hay versiones.</p>}
      <p role="status">{message}</p>
    </section>
  </div>;
}
