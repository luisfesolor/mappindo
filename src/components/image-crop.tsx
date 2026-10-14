"use client";
import { Action } from "./action";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { cropRectangle, prepareImage } from "@/lib/image-processing";
import { useDialogBackdrop } from "./dialog-backdrop";

export function ImageCrop({
  file,
  kind,
  onCancel,
  onConfirm,
  onReselect,
  initialCrop = { zoom: 1, x: 0.5, y: 0.5 },
  onCropChange,
}: {
  file: File;
  kind: "AVATAR" | "COVER" | "PHOTO";
  onCancel: () => void;
  onConfirm: (file: File) => Promise<void>;
  onReselect: () => void;
  initialCrop?: { zoom: number; x: number; y: number };
  onCropChange?: (crop: { zoom: number; x: number; y: number }) => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const image = useRef<HTMLImageElement | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [crop, setCrop] = useState(initialCrop);
  const backdrop = useDialogBackdrop(busy, onCancel);
  // Profile cover uses 3:1; plan cards use 1.92:1, close to their detail crop.
  const ratio = kind === "AVATAR" ? 1 : kind === "COVER" ? 3 : 1.92;
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    const element = dialog.current;
    element?.showModal();
    const url = URL.createObjectURL(file);
    const img = new Image();
    let active = true;
    image.current = img;
    img.onload = () => setReady(true);
    img.onerror = () =>
      setError("No pudimos abrir la imagen. Elige otro archivo.");
    // Strict Mode may clean up its first effect before image loading starts.
    queueMicrotask(() => { if (active) img.src = url; });
    return () => {
      active = false;
      img.onload = null;
      img.onerror = null;
      img.removeAttribute("src");
      URL.revokeObjectURL(url);
      element?.close();
      previous?.focus({ preventScroll: true });
    };
  }, [file]);
  useEffect(() => {
    if (!ready || !image.current || !canvas.current) return;
    const rect = cropRectangle(
      image.current.naturalWidth,
      image.current.naturalHeight,
      ratio,
      crop,
    );
    const view = canvas.current;
    view.width = 720;
    view.height = Math.round(720 / ratio);
    view
      .getContext("2d")
      ?.drawImage(
        image.current,
        rect.x,
        rect.y,
        rect.width,
        rect.height,
        0,
        0,
        view.width,
        view.height,
      );
  }, [ready, ratio, crop]);
  async function confirm() {
    if (!image.current || !ready) return;
    setBusy(true);
    setError("");
    try {
      const result = await prepareImage(
        image.current,
        ratio,
        crop,
        kind === "AVATAR" ? 800 : 1920,
      );
      await onConfirm(result);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No pudimos preparar la imagen.",
      );
      setBusy(false);
    }
  }
  return (
    <dialog
      {...backdrop}
      ref={dialog}
      className="polish-dialog crop-dialog"
      aria-label="Ajustar imagen"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) onCancel();
      }}
    >
      <h2>Ajustar {kind === "AVATAR" ? "foto de perfil" : "portada"}</h2>
      <p>Acerca y mueve la imagen hasta encuadrarla como quieres.</p>
      <canvas
        ref={canvas}
        className={kind === "AVATAR" ? "crop-preview circular" : "crop-preview"}
        aria-label="Vista previa del recorte"
      />
      {(
        [
          ["zoom", "Acercar", 1, 3],
          ["x", "Posición horizontal", 0, 1],
          ["y", "Posición vertical", 0, 1],
        ] as const
      ).map(([key, label, min, max]) => (
        <label key={key}>
          {label}
          <input
            type="range"
            min={min}
            max={max}
            step="0.01"
            value={crop[key]}
            style={{ "--crop-progress": `${(crop[key] - min) / (max - min) * 100}%` } as CSSProperties}
            disabled={!ready || busy}
            onChange={(e) => {
              const next = { ...crop, [key]: Number(e.target.value) };
              setCrop(next);
              onCropChange?.(next);
            }}
          />
        </label>
      ))}
      <p role={error ? "alert" : "status"}>
        {error ||
          (busy
            ? "Preparando y comprimiendo imagen…"
            : "Optimizaremos la imagen antes de subirla.")}
      </p>
      <div className="polish-dialog-actions">
        <Action
          type="button"
          variant="text"
          autoFocus
          disabled={busy}
          onClick={onCancel}
        >
          Cancelar
        </Action>
        <Action
          type="button"
          variant="text"
          disabled={busy}
          onClick={onReselect}
        >
          Elegir otra
        </Action>
        <Action type="button" disabled={!ready || busy} onClick={confirm}>
          {busy ? "Preparando…" : "Confirmar selección"}
        </Action>
      </div>
    </dialog>
  );
}
