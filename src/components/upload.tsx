"use client";
import { Action } from "./action";
import { useEffect, useRef, useState, type DragEvent } from "react";
import { useRouter } from "next/navigation";
import { ImageIcon, Camera, FileText } from "lucide-react";
import { ImageCrop } from "./image-crop";
import { ProfileMediaActions } from "./profile-media-dialog";
import {
  MAX_SOURCE_IMAGE_BYTES,
  SOURCE_IMAGE_MESSAGE,
  sourceImageTypes,
} from "@/lib/image-processing";
import { Photo } from "./photo";
import { transferUpload } from "@/lib/upload-transport";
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
  existingSelected,
  onChooseExisting,
  onActivateExisting,
  onRemoved,
  deferSave = true,
}: {
  kind: "AVATAR" | "COVER" | "PHOTO" | "IDENTITY" | "PROFESSIONAL";
  tourId?: string;
  currentUrl?: string;
  onUploaded?: (id: string, url: string) => void | Promise<void>;
  onBusy?: (busy: boolean) => void;
  onRemove?: () => void;
  onSelectionPending?: (pending: boolean) => void;
  existingSelected?: boolean;
  onChooseExisting?: () => void;
  onActivateExisting?: () => Promise<void>;
  onRemoved?: () => void;
  deferSave?: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [source, setSource] = useState<File | null>(null);
  const [cropOpen, setCropOpen] = useState(false);
  const [crop, setCrop] = useState({ zoom: 1, x: 0.5, y: 0.5 });
  const [file, setFile] = useState<File | null>(null);
  const [receivedFile, setReceivedFile] = useState<{ name: string; size: number } | null>(null);
  const [preview, setPreview] = useState("");
  const [saved, setSaved] = useState(currentUrl ?? "");
  const [description, setDescription] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);
  const [dragOver, setDragOver] = useState(false);
  const [hasError, setHasError] = useState(false);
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
  function selectFile(selected: File) {
    setMessage("");
    setHasError(false);
    setPreview("");
    setFile(null);
    setReceivedFile(null);
    setSource(null);
    if (selected.size > (privateFile ? MAX_UPLOAD_BYTES : MAX_SOURCE_IMAGE_BYTES) || !selected.size) {
      onSelectionPending?.(false);
      setMessage(!selected.size ? "El archivo está vacío." : privateFile ? MAX_UPLOAD_MESSAGE : SOURCE_IMAGE_MESSAGE);
      setHasError(true);
      return;
    }
    if (![...(privateFile ? imageTypes : sourceImageTypes), ...(privateFile ? ["application/pdf"] : [])].includes(selected.type)) {
      onSelectionPending?.(false);
      setMessage("Formato no permitido. Usa JPG, PNG, WebP" + (privateFile ? " o PDF." : " o HEIC."));
      setHasError(true);
      return;
    }
    onSelectionPending?.(true);
    if (!privateFile) {
      setSource(selected);
      setCrop({ zoom: 1, x: 0.5, y: 0.5 });
      setCropOpen(true);
      return;
    }
    setFile(selected);
    setMessage("Documento seleccionado. Describe qué documento estás enviando y confirma el envío.");
    if (selected.type.startsWith("image/")) setPreview(URL.createObjectURL(selected));
  }
  function onPhotoDrag(event: DragEvent<HTMLElement>, phase: "enter" | "leave" | "over" | "drop") {
    if (privateFile || busy || source) return;
    if (phase === "leave") {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      setDragOver(dragDepth.current > 0);
      return;
    }
    if (!Array.from(event.dataTransfer.types).includes("Files")) return;
    event.preventDefault();
    if (phase === "enter") dragDepth.current += 1;
    if (phase === "drop") {
      dragDepth.current = 0;
      const selected = event.dataTransfer.files[0];
      if (selected) selectFile(selected);
    }
    setDragOver(dragDepth.current > 0 && phase !== "drop");
  }
  async function upload(prepared: File | null = file) {
    const file = prepared;
    if (!file) return;
    setBusy(true);
    setHasError(false);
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
      await transferUpload(file, intent.url, intent.id, setProgress, () =>
        setMessage("Reintentando carga segura…"),
      );
      setMessage("Validando archivo…");
      const result = await fetch(`/api/uploads/${intent.id}/complete`, {
        method: "POST",
      });
      const data = await result.json();
      if (!result.ok) throw Error(data.error);
      await onUploaded?.(data.id, data.url ?? "");
      if (privateFile) setReceivedFile({ name: file.name, size: file.size });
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
      if (kind !== "PHOTO") router.refresh();
    } catch (error) {
      setHasError(true);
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
      className={`uploader ${kind === "AVATAR" ? "avatar-uploader" : ""} ${kind === "COVER" ? "cover-uploader" : ""} ${kind === "PHOTO" ? "uploader-photo" : ""}`}
      aria-label={label}
      aria-busy={busy}
      data-drag-over={dragOver || undefined}
      data-error={hasError || undefined}
      onDragEnter={(event) => onPhotoDrag(event, "enter")}
      onDragLeave={(event) => onPhotoDrag(event, "leave")}
      onDragOver={(event) => onPhotoDrag(event, "over")}
      onDrop={(event) => onPhotoDrag(event, "drop")}
    >
      {source && cropOpen && !privateFile && (
        <ImageCrop
          key={source.name + source.lastModified}
          file={source}
          kind={kind as "AVATAR" | "COVER" | "PHOTO"}
          initialCrop={crop}
          onCropChange={setCrop}
          onCancel={() => {
            setCropOpen(false);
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
      {source && !cropOpen && !privateFile && <div className="profile-media-actions">
        <Action type="button" variant="secondary" disabled={busy} onClick={() => setCropOpen(true)}>Continuar ajuste de imagen</Action>
        <Action type="button" variant="text" disabled={busy} onClick={() => { setSource(null); onSelectionPending?.(false); }}>Descartar selección</Action>
      </div>}
      {kind === "AVATAR" || kind === "COVER" ? (
        <div className="avatar-photo-content">
          {(preview || saved) && (
            <button
              type="button"
              className={`image-action avatar-photo-choice${existingSelected ? " selected" : ""}`}
              aria-pressed={existingSelected}
              aria-label={
                file
                  ? "Nueva foto seleccionada"
                  : kind === "COVER"
                    ? "Seleccionar Tu portada"
                    : "Seleccionar Tu foto"
              }
              disabled={busy || !!file}
              onClick={onChooseExisting}
            >
              <Photo
                src={preview || saved}
                alt=""
                width={kind === "COVER" ? 360 : 160}
                height={kind === "COVER" ? 203 : 160}
                priority
              />
              <span>
                {file ? "Seleccionada · pendiente de confirmar" : kind === "COVER" ? "Tu portada" : "Tu foto"}
              </span>
            </button>
          )}
          <Action
            type="button"
            variant="secondary"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            {preview || saved
              ? kind === "COVER"
                ? "Reemplazar portada"
                : "Reemplazar foto"
              : "Subir mi foto"}
          </Action>
          {!preview && !saved && (
            <small>JPG, PNG, WebP o HEIC · hasta 8 MB</small>
          )}
        </div>
      ) : !privateFile ? (
        <button
          type="button"
          className="image-action photo-dropzone"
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
                JPG, PNG, WebP o HEIC · hasta 8 MB · se optimiza antes de subir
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
          <strong>{file ? "Reemplazar documento" : "Subir documento"}</strong>
          <span>PDF, JPG, PNG o WebP · máximo 4 MB</span>
        </button>
      )}
      {privateFile && preview && (
        <Photo src={preview} alt="Vista previa del documento seleccionado" />
      )}
      {privateFile && (file || receivedFile) && (
        <div className="upload-document-file" role="status">
          <FileText size={24} aria-hidden="true" />
          <div>
            <strong>{file ? busy ? "Enviando documento" : "Documento seleccionado" : "Documento recibido · pendiente de revisión"}</strong>
            <span>{(file || receivedFile)!.name}</span>
            <small>{((file || receivedFile)!.size / 1024 / 1024).toFixed(1)} MB{file ? " · pendiente de envío" : " · recepción confirmada"}</small>
          </div>
        </div>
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
              : sourceImageTypes.join(",")
          }
          onChange={(e) => {
            const selected = e.target.files?.[0];
            if (!selected) return;
            selectFile(selected);
            if (!privateFile) e.target.value = "";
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
          <small>Describe el documento con al menos 2 caracteres para enviarlo.</small>
        </label>
      )}
      {file && !privateFile && (
        <p>
          {file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB
        </p>
      )}
      {busy && (
        <progress max={100} value={progress} aria-label="Progreso de carga" />
      )}
      {["AVATAR", "COVER"].includes(kind) && saved && (
        <div className="profile-media-asset-actions">
          <Action
            type="button"
            variant="destructive-quiet"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              onBusy?.(true);
              try {
                setHasError(false);
                const r = await fetch("/api/uploads", {
                  method: "DELETE",
                  headers: { "Content-Type": "application/json" },
                  body: JSON.stringify({ kind }),
                });
                if (!r.ok) throw Error("No pudimos eliminar la foto.");
                setSaved("");
                setPreview("");
                setFile(null);
                onRemoved?.();
                setMessage(
                  kind === "COVER"
                    ? "Foto eliminada. Volverás a ver tu portada elegida."
                    : "Foto eliminada. Volverás a ver tu avatar.",
                );
                router.refresh();
              } catch (e) {
                setHasError(true);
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
          </Action>
        </div>
      )}
      <ProfileMediaActions busy={busy}>
        {kind === "PHOTO" && file && (
          <Action
            type="button"
            variant="text"
            disabled={busy}
            onClick={() => {
              setFile(null);
              setPreview("");
              setMessage("");
              setHasError(false);
              onSelectionPending?.(false);
              if (input.current) input.current.value = "";
            }}
          >
            Descartar selección
          </Action>
        )}
        {kind === "PHOTO" && saved && onRemove && (
          <Action
            type="button"
            variant="destructive-quiet"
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
          </Action>
        )}
        {(privateFile ||
          file ||
          busy ||
          ((kind === "AVATAR" || kind === "COVER") &&
            saved &&
            existingSelected &&
            onActivateExisting)) && (
          <Action
            type="button"
            disabled={
              busy ||
              (!file &&
                !(
                  (kind === "AVATAR" || kind === "COVER") &&
                  saved &&
                  existingSelected &&
                  onActivateExisting
                )) ||
              (privateFile && description.trim().length < 2)
            }
            onClick={async () => {
              if (file) return upload();
              if (!onActivateExisting) return;
              setBusy(true);
              onBusy?.(true);
              setMessage("");
              setHasError(false);
              try {
                await onActivateExisting();
              } catch (e) {
                setHasError(true);
                setMessage(
                  e instanceof Error
                    ? e.message
                    : kind === "COVER"
                      ? "No pudimos seleccionar tu portada."
                      : "No pudimos seleccionar tu foto.",
                );
              } finally {
                setBusy(false);
                onBusy?.(false);
              }
            }}
          >
            {busy
              ? "Cargando…"
              : privateFile
                ? "Enviar documento"
                : deferSave
                  ? kind === "COVER"
                    ? "Confirmar portada"
                    : kind === "AVATAR" ? "Confirmar foto" : "Guardar foto"
                  : saved
                    ? "Reemplazar foto"
                    : "Subir foto"}
          </Action>
        )}
      </ProfileMediaActions>
      <p role="status">{message}</p>
    </section>
  );
}
