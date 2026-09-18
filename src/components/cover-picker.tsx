"use client";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { coverIds, coverNames, presetCover } from "@/modules/auth/covers";
import { Photo } from "./photo";
import { Upload } from "./upload";
import { useMediaDialog } from "./profile-media-dialog";
export function CoverPicker({
  selected,
  mode,
  url,
  customUrl,
  embedded = false,
}: {
  selected: string;
  mode: string;
  url: string;
  customUrl: string;
  embedded?: boolean;
}) {
  const [open, setOpen] = useState(embedded),
    [tab, setTab] = useState(mode === "CUSTOM" ? "photo" : "preset"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  const media = useMediaDialog();
  const [pending, setPending] = useState(selected);
  async function savePreset() {
    setBusy(true);
    media?.busy(true);
    try {
      const r = await fetch("/api/profile/cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ coverPresetId: pending }),
      });
      if (!r.ok) throw Error();
      setMessage("Portada actualizada.");
      router.refresh();
      media?.saved();
    } catch {
      setMessage("No pudimos cambiar la portada. Inténtalo de nuevo.");
    } finally {
      setBusy(false);
      media?.busy(false);
    }
  }
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);
  return (
    <section className="cover-picker" aria-label="Portada de tu perfil">
      {!embedded && (
        <div className="own-profile-cover">
          <Photo sizes="100vw" src={url} alt="Portada de tu perfil" />
          <button
            ref={trigger}
            disabled={busy}
            className="secondary"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Camera size={17} />
            Cambiar portada
          </button>
        </div>
      )}
      {open && (
        <div className="cover-picker-body">
          <h2 tabIndex={-1} ref={heading}>
            Elige tu portada
          </h2>
          <div className="avatar-tabs">
            <button
              aria-pressed={tab === "preset"}
              className={tab === "preset" ? "" : "secondary"}
              disabled={busy}
              onClick={() => setTab("preset")}
            >
              Portadas Mappindo
            </button>
            <button
              aria-pressed={tab === "photo"}
              className={tab === "photo" ? "" : "secondary"}
              disabled={busy}
              onClick={() => setTab("photo")}
            >
              Subir mi foto
            </button>
          </div>
          {tab === "preset" ? (
            <>
              <div className="cover-grid">
                {coverIds.map((id) => (
                  <button
                    key={id}
                    disabled={busy}
                    aria-pressed={pending === id}
                    className={pending === id ? "selected" : ""}
                    onClick={() => setPending(id)}
                  >
                    <Image
                      src={presetCover(id)}
                      width={360}
                      height={120}
                      alt=""
                      sizes="(max-width:700px) 90vw, 340px"
                    />
                    <span>
                      {coverNames[id]}
                      {pending === id ? " · Seleccionada" : ""}
                    </span>
                  </button>
                ))}
              </div>
              <button type="button" disabled={busy} onClick={savePreset}>
                Guardar portada
              </button>
            </>
          ) : (
            <Upload
              kind="COVER"
              currentUrl={customUrl}
              deferSave
              onUploaded={() => media?.saved()}
              onBusy={(value) => {
                setBusy(value);
                media?.busy(value);
              }}
            />
          )}
          <p role="status">{message}</p>
          {!embedded && (
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                requestAnimationFrame(() =>
                  trigger.current?.focus({ preventScroll: true }),
                );
              }}
            >
              Cerrar selector
            </button>
          )}
        </div>
      )}
    </section>
  );
}
