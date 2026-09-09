"use client";
import { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Camera } from "lucide-react";
import { coverIds, coverNames, presetCover } from "@/modules/auth/covers";
import { Photo } from "./photo";
import { Upload } from "./upload";
export function CoverPicker({
  selected,
  mode,
  url,
  customUrl,
}: {
  selected: string;
  mode: string;
  url: string;
  customUrl: string;
}) {
  const [open, setOpen] = useState(false),
    [tab, setTab] = useState("preset"),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const router = useRouter();
  const heading = useRef<HTMLHeadingElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) heading.current?.focus();
  }, [open]);
  return (
    <section className="cover-picker" aria-label="Portada de tu perfil">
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
            <div className="cover-grid">
              {coverIds.map((id) => (
                <button
                  key={id}
                  disabled={busy}
                  aria-pressed={selected === id && mode === "PRESET"}
                  className={
                    selected === id && mode === "PRESET" ? "selected" : ""
                  }
                  onClick={async () => {
                    setBusy(true);
                    try {
                      const r = await fetch("/api/profile/cover", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ coverPresetId: id }),
                      });
                      if (!r.ok) throw Error();
                      setMessage("Portada actualizada.");
                      router.refresh();
                    } catch {
                      setMessage(
                        "No pudimos cambiar la portada. Inténtalo de nuevo.",
                      );
                    } finally {
                      setBusy(false);
                    }
                  }}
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
                    {selected === id && mode === "PRESET"
                      ? " · Seleccionada"
                      : ""}
                  </span>
                </button>
              ))}
            </div>
          ) : (
            <Upload kind="COVER" currentUrl={customUrl} onBusy={setBusy} />
          )}
          <p role="status">{message}</p>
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
        </div>
      )}
    </section>
  );
}
