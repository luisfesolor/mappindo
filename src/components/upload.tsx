"use client";
import { useState } from "react";
export function Upload({
  kind,
  tourId,
}: {
  kind: "PHOTO" | "IDENTITY" | "PROFESSIONAL";
  tourId?: string;
}) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const file = data.get("file");
        if (!(file instanceof File) || !file.size) return;
        if (file.size > 8 * 1024 * 1024) {
          setMessage("El máximo es 8 MB.");
          return;
        }
        setBusy(true);
        try {
          const query = new URLSearchParams({
            kind,
            ...(tourId ? { tourId } : {}),
            alt: String(data.get("alt") ?? ""),
          });
          const r = await fetch(`/api/uploads?${query}`, {
            method: "POST",
            headers: {
              "Content-Type": file.type || "application/octet-stream",
            },
            body: file,
          });
          const result = await r.json();
          if (!r.ok) setMessage(result.error);
          else window.location.reload();
        } catch {
          setMessage("No pudimos subir el archivo. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label>
        {kind === "PHOTO"
          ? "Fotografía de la experiencia"
          : "Documento para revisión"}
        <input
          type="file"
          name="file"
          required
          accept={
            kind === "PHOTO"
              ? "image/jpeg,image/png,image/webp"
              : "image/jpeg,image/png,image/webp,application/pdf"
          }
        />
        <small>
          Máximo 8 MB.{" "}
          {kind !== "PHOTO" &&
            "Solo podrá consultarlo el equipo autorizado de revisión."}
        </small>
      </label>
      {kind === "PHOTO" && (
        <label>
          Describe la fotografía
          <input name="alt" required minLength={3} maxLength={200} />
        </label>
      )}
      <button disabled={busy}>{busy ? "Subiendo…" : "Subir archivo"}</button>
      <p role="status">{message}</p>
    </form>
  );
}
