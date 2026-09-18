"use client";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, Camera, FileText } from "lucide-react";
import { ImageCrop } from "./image-crop";
import {
  MAX_SOURCE_IMAGE_BYTES,
  SOURCE_IMAGE_MESSAGE,
} from "@/lib/image-processing";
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
  onRemove,
  onSelectionPending,
  deferSave = false,
}: {
  kind: "AVATAR" | "COVER" | "PHOTO" | "IDENTITY" | "PROFESSIONAL";
  tourId?: string;
  currentUrl?: string;
  onUploaded?: (id: string, url: string) => void | Promise<void>;
  onBusy?: (busy: boolean) => void;
  onRemove?: () => void;
  onSelectionPending?: (pending: boolean) => void;
  deferSave?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [source, setSource] = useState<File | null>(null);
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
  async function upload(prepared: File | null = file) {
    const file = prepared;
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
      onSelectionPending?.(false);
      setFile(null);
      setPreview("");
      if (input.current) input.current.value = "";
      setMessage(
        privateFile
          ? "Documento enviado. Está pendiente de revisión."
          : kind === "PHOTO"
            ? "Foto cargada."
            : kind === "COVER"
              ? "Portada de perfil actualizada."
              : "Foto de perfil actualizada.",
      );
      await onUploaded?.(data.id, data.url ?? "");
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
      className={`uploader ${kind === "AVATAR" ? "avatar-uploader" : ""} ${kind === "PHOTO" ? "uploader-photo" : ""}`}
      aria-label={label}
      aria-busy={busy}
    >
      {source && !privateFile && (
        <ImageCrop
          key={source.name + source.lastModified}
          file={source}
          kind={kind as "AVATAR" | "COVER" | "PHOTO"}
          onCancel={() => {
            setSource(null);
            onSelectionPending?.(false);
            input.current
              ?.closest("section")
              ?.querySelector<HTMLButtonElement>(".photo-dropzone")
              ?.focus();
          }}
          onReselect={() => input.current?.click()}
          onConfirm={async (prepared) => {
            setFile(prepared);
            setPreview(URL.createObjectURL(prepared));
            setSource(null);
            if (!deferSave) await upload(prepared);
          }}
        />
      )}
      {!privateFile ? (
        <button
          type="button"
          className="photo-dropzone"
          disabled={busy}
          onClick={() => input.current?.click()}
          aria-label={
            preview || saved
              ? `Cambiar ${label.toLowerCase()}`
              : kind === "PHOTO"
                ? "Agrega una foto de portada"
                : `Agregar ${label.toLowerCase()}`
          }
        >
          {preview || saved ? (
            <>
              <Photo src={preview || saved} alt={label} />
              <span className="photo-change">
                <Camera size={16} />
                Cambiar foto
              </span>
            </>
          ) : (
            <>
              <ImageIcon size={32} />
              <strong>
                {kind === "PHOTO"
                  ? "Agrega una foto de portada"
                  : `Agregar ${label.toLowerCase()}`}
              </strong>
              <span>
                JPG, PNG o WebP · hasta 8 MB · se optimiza antes de subir
              </span>
            </>
          )}
        </button>
      ) : (
        <button
          type="button"
          className="document-dropzone"
          disabled={busy}
          onClick={() => input.current?.click()}
        >
          <FileText size={28} />
          <strong>{file ? "Cambiar documento" : "Subir documento"}</strong>
          <span>PDF, JPG, PNG o WebP · máximo 4 MB</span>
        </button>
      )}
      {privateFile && preview && (
        <Photo src={preview} alt="Vista previa del documento seleccionado" />
      )}
      <label className="upload-native-label">
        <span className="sr-only">{label}</span>
        <input
          ref={input}
          type="file"
          className="upload-native-input"
          tabIndex={-1}
          disabled={busy}
          accept={
            privateFile
              ? "image/jpeg,image/png,image/webp,application/pdf"
              : imageTypes.join(",")
          }
          onChange={(e) => {
            setMessage("");
            setPreview("");
            setFile(null);
            setSource(null);
            onSelectionPending?.(false);
            const selected = e.target.files?.[0];
            if (!selected) {
              setFile(null);
              return;
            }
            if (
              selected.size >
                (privateFile ? MAX_UPLOAD_BYTES : MAX_SOURCE_IMAGE_BYTES) ||
              !selected.size
            ) {
              setFile(null);
              setMessage(
                !selected.size
                  ? "El archivo está vacío."
                  : privateFile
                    ? MAX_UPLOAD_MESSAGE
                    : SOURCE_IMAGE_MESSAGE,
              );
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
            onSelectionPending?.(true);
            if (!privateFile) {
              setSource(selected);
              e.target.value = "";
              return;
            }
            setFile(selected);
            if (selected.type.startsWith("image/"))
              setPreview(URL.createObjectURL(selected));
          }}
        />
      </label>
      {privateFile && (
        <small>Solo el equipo autorizado podrá consultar el documento.</small>
      )}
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
        {kind === "PHOTO" && file && (
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => {
              setFile(null);
              setPreview("");
              setMessage("");
              onSelectionPending?.(false);
              if (input.current) input.current.value = "";
            }}
          >
            Descartar selección
          </button>
        )}
        {kind === "PHOTO" && saved && onRemove && (
          <button
            type="button"
            className="secondary"
            disabled={busy}
            onClick={() => {
              setSaved("");
              setPreview("");
              setFile(null);
              onSelectionPending?.(false);
              if (input.current) input.current.value = "";
              onRemove();
              setMessage("La foto se eliminará al guardar el borrador.");
            }}
          >
            Eliminar foto
          </button>
        )}
        {(privateFile || file || busy) && (
          <button
            type="button"
            disabled={
              busy || !file || (privateFile && description.trim().length < 3)
            }
            onClick={() => upload()}
          >
            {busy
              ? "Cargando…"
              : privateFile
                ? "Enviar documento"
                : deferSave
                  ? kind === "COVER"
                    ? "Guardar portada"
                    : "Guardar foto"
                  : saved
                    ? "Reemplazar foto"
                    : "Subir foto"}
          </button>
        )}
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
