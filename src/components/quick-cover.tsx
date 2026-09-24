"use client";
import { Action } from "@/components/action";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus } from "lucide-react";
import { Upload } from "./upload";
export function QuickCover({ tourId, name }: { tourId: string; name: string }) {
  const [open, setOpen] = useState(false),
    [uploadId, setUploadId] = useState(""),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);
  function close() {
    setOpen(false);
    requestAnimationFrame(() =>
      trigger.current?.focus({ preventScroll: true }),
    );
  }
  return (
    <div className="quick-cover">
      {!open ? (
        <button
          ref={trigger}
          className="quick-cover-trigger"
          onClick={() => setOpen(true)}
          aria-label={`Agregar foto a ${name}`}
        >
          <ImagePlus size={28} />
          <span>Agregar foto de portada</span>
        </button>
      ) : (
        <div className="quick-cover-editor">
          <h4 ref={heading} tabIndex={-1}>
            Portada de {name}
          </h4>
          <Upload
            kind="PHOTO"
            tourId={tourId}
            onBusy={setBusy}
            onUploaded={(id) => setUploadId(id)}
          />
          <div className="upload-actions">
            <Action variant="primary"
              disabled={!uploadId || busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const r = await fetch(`/api/tours/${tourId}/cover`, {
                    method: "PUT",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ uploadId }),
                  });
                  const data = await r.json();
                  if (!r.ok) throw Error(data.error);
                  setMessage("Portada guardada. El plan está en borrador.");
                  setOpen(false);
                  router.refresh();
                } catch (e) {
                  setMessage(
                    e instanceof Error
                      ? e.message
                      : "No pudimos guardar la portada.",
                  );
                } finally {
                  setBusy(false);
                }
              }}
            >
              Guardar portada
            </Action>
            <button className="secondary" disabled={busy} onClick={close}>
              Cerrar
            </button>
          </div>
          <small>Guardar la portada devuelve el plan a borrador.</small>
        </div>
      )}
      <p role="status">{message}</p>
    </div>
  );
}
