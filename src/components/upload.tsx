"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Photo } from "./photo";
import {
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_MESSAGE,
  imageTypes,
} from "@/modules/storage/validation";
export function Upload({
  kind,
  tourId,
  currentUrl,
  onUploaded,
  onBusy,
}: {
  kind: "AVATAR" | "COVER" | "PHOTO" | "IDENTITY" | "PROFESSIONAL";
  tourId?: string;
  currentUrl?: string;
  onUploaded?: (id: string, url: string) => void;
  onBusy?: (busy: boolean) => void;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [saved, setSaved] = useState(currentUrl ?? "");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const privateFile = kind === "IDENTITY" || kind === "PROFESSIONAL";
  const label =
    kind === "COVER"
      ? "Portada de perfil"
      : kind === "AVATAR"
        ? "Foto de perfil"
        : kind === "PHOTO"
          ? "Foto de portada"
          : "Documento para revisión";
  useEffect(
    () => () => {
      if (preview) URL.revokeObjectURL(preview);
    },
    [preview],
  );
  async function upload() {
    if (!file) return;
    setBusy(true);
    onBusy?.(true);
    setMessage("Preparando carga…");
    setProgress(0);
    try {
      const mime = file.type;
      const r = await fetch("/api/uploads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          tourId,
          name: file.name,
          mimeType: mime,
          sizeBytes: file.size,
          description:
            description.trim() ||
            (privateFile ? "Documento de verificación" : label),
        }),
      });
      const intent = await r.json();
      if (!r.ok) throw Error(intent.error);
      setMessage("Subiendo archivo…");
      await new Promise<void>((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("PUT", intent.url);
        xhr.setRequestHeader("Content-Type", mime);
        xhr.timeout = 120000;
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable)
            setProgress(Math.round((e.loaded / e.total) * 100));
        };
        xhr.onerror = () =>
          reject(
            Error(
              "No pudimos conectar con el almacenamiento. Inténtalo de nuevo.",
            ),
          );
        xhr.ontimeout = () =>
          reject(Error("La carga tardó demasiado. Inténtalo de nuevo."));
        xhr.onload = () =>
          xhr.status >= 200 && xhr.status < 300
            ? resolve()
            : reject(
                Error(
                  "El almacenamiento rechazó la carga. Inténtalo de nuevo.",
                ),
              );
        xhr.send(file);
      });
      setMessage("Validando archivo…");
      const result = await fetch(`/api/uploads/${intent.id}/complete`, {
        method: "POST",
      });
      const data = await result.json();
      if (!result.ok) throw Error(data.error);
      setSaved(data.url ?? "");
      setFile(null);
      setPreview("");
      if (input.current) input.current.value = "";
      setMessage(
        privateFile
          ? "Documento enviado. Está pendiente de revisión."
          : kind === "PHOTO"
            ? "Foto cargada. Guarda los cambios para usarla como portada."
            : kind === "COVER"
              ? "Portada de perfil actualizada."
              : "Foto de perfil actualizada.",
      );
      onUploaded?.(data.id, data.url ?? "");
      if (kind !== "PHOTO") router.refresh();
    } catch (error) {
      setMessage(
        error instanceof Error ? error.message : "No pudimos subir el archivo.",
      );
    } finally {
      setBusy(false);
      onBusy?.(false);
    }
  }
  return (
    <section
      className={`uploader ${kind === "AVATAR" ? "avatar-uploader" : ""}`}
      aria-label={label}
      aria-busy={busy}
    >
      {!privateFile && <Photo src={preview || saved} alt={label} />}
      {privateFile && preview && (
        <Photo src={preview} alt="Vista previa del documento seleccionado" />
      )}
      <label>
        {label}
        <input
          ref={input}
          type="file"
          disabled={busy}
          accept={
            privateFile
              ? "image/jpeg,image/png,image/webp,application/pdf"
              : imageTypes.join(",")
          }
          onChange={(e) => {
            setMessage("");
            setPreview("");
            const selected = e.target.files?.[0];
            if (!selected) {
              setFile(null);
              return;
            }
            if (selected.size > MAX_UPLOAD_BYTES || !selected.size) {
              setFile(null);
              setMessage(MAX_UPLOAD_MESSAGE);
              return;
            }
            if (
              ![
                ...imageTypes,
                ...(privateFile ? ["application/pdf"] : []),
              ].includes(selected.type)
            ) {
              setFile(null);
              setMessage(
                "Formato no permitido. Usa JPG, PNG, WebP" +
                  (privateFile ? " o PDF." : "."),
              );
              return;
            }
            setMessage("");
            setPreview("");
            setFile(selected);
            if (selected.type.startsWith("image/"))
              setPreview(URL.createObjectURL(selected));
          }}
        />
        <small>
          {privateFile ? "JPG, PNG, WebP o PDF" : "JPG, PNG o WebP"} · Máximo 4
          MB.
          {privateFile
            ? " Solo el equipo autorizado podrá consultar el documento."
            : ""}
        </small>
      </label>
      {privateFile && (
        <label>
          ¿Qué documento estás enviando?
          <input
            value={description}
            maxLength={200}
            placeholder={
              kind === "IDENTITY"
                ? "Ej. documento de identidad"
                : "Ej. acreditación profesional"
            }
            onChange={(e) => setDescription(e.target.value)}
          />
        </label>
      )}
      {file && (
        <p>
          {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
        </p>
      )}
      {busy && (
        <progress max={100} value={progress} aria-label="Progreso de carga" />
      )}
      <div className="upload-actions">
        <button
          type="button"
          disabled={
            busy || !file || (privateFile && description.trim().length < 3)
          }
          onClick={upload}
        >
          {busy
            ? "Cargando…"
            : privateFile
              ? "Enviar documento"
              : saved
                ? "Reemplazar foto"
                : "Subir foto"}
        </button>
        {["AVATAR", "COVER"].includes(kind) && saved && (
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              onBusy?.(true);
              try {
                const r = await fetch("/api/uploads", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ kind }),
                });
                if (!r.ok) throw Error("No pudimos eliminar la foto.");
                setSaved("");
                setPreview("");
                setFile(null);
                setMessage(
                  kind === "COVER"
                    ? "Foto eliminada. Volverás a ver tu portada elegida."
                    : "Foto eliminada. Volverás a ver tu avatar.",
                );
                router.refresh();
              } catch (e) {
                setMessage(
                  e instanceof Error
                    ? e.message
                    : "No pudimos eliminar la foto.",
                );
              } finally {
                setBusy(false);
                onBusy?.(false);
              }
            }}
          >
            Eliminar foto
          </button>
        )}
      </div>
      <p role="status">{message}</p>
    </section>
  );
}
