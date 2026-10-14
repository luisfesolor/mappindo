"use client";
import { Action } from "./action";
import { useState, useRef } from "react";
import { useRouter } from "next/navigation";
import { Camera, Check } from "lucide-react";
import { coverIds, coverNames, presetCover } from "@/modules/auth/covers";
import { Photo } from "./photo";
import { Upload } from "./upload";
import { ProfileMediaActions, useMediaDialog } from "./profile-media-dialog";
function CoverOption({
  src,
  label,
  selected,
  busy,
  onChoose,
}: {
  src: string;
  label: string;
  selected: boolean;
  busy: boolean;
  onChoose: () => void;
}) {
  return (
    <button
      type="button"
      disabled={busy}
      aria-pressed={selected}
      aria-label={`Seleccionar ${label}`}
      className={`image-action cover-option${selected ? " selected" : ""}`}
      onClick={onChoose}
    >
      <span className="cover-option-preview">
        <Photo src={src} alt="" width={360} height={203} sizes="(max-width:700px) 90vw, 340px" />
        {selected && <Check className="media-selected-mark" size={16} aria-hidden="true" />}
      </span>
      <span className="cover-option-label">{label}</span>
    </button>
  );
}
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
  const [activeMode, setActiveMode] = useState(mode);
  const [choice, setChoice] = useState(
    mode === "CUSTOM" && customUrl ? "photo" : selected,
  );
  const choiceBeforeUpload = useRef(choice);
  const uploadPending = useRef(false);
  async function saveSelection() {
    setBusy(true);
    media?.busy(true);
    try {
      const r = await fetch("/api/profile/cover", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          choice === "photo"
            ? { useCover: true }
            : { coverPresetId: choice },
        ),
      });
      if (!r.ok) throw Error();
      setActiveMode(choice === "photo" ? "CUSTOM" : "PRESET");
      choiceBeforeUpload.current = choice;
      uploadPending.current = false;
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
  const trigger = useRef<HTMLButtonElement>(null);
  return (
    <section className="profile-media-picker cover-picker" aria-label="Portada de tu perfil">
      {!embedded && (
        <div className="own-profile-cover">
          <Photo sizes="100vw" src={url} alt="Portada de tu perfil" />
          <Action
            ref={trigger}
            disabled={busy}
            variant="secondary"
            aria-expanded={open}
            onClick={() => setOpen(!open)}
          >
            <Camera size={17} />
            Cambiar portada
          </Action>
        </div>
      )}
      {open && (
        <div className="cover-picker-body">
          <div className="avatar-tabs">
            <button
              aria-pressed={tab === "preset"}
              className="tab-action"
              disabled={busy}
              onClick={() => setTab("preset")}
            >
              Portadas Mappindo
            </button>
            <button
              aria-pressed={tab === "photo"}
              className="tab-action"
              disabled={busy}
              onClick={() => setTab("photo")}
            >
              Subir mi foto
            </button>
          </div>
          {tab === "preset" && (
            <>
              <div className="cover-grid">
                {customUrl && (
                  <CoverOption src={customUrl} label="Tu portada" selected={choice === "photo"} busy={busy} onChoose={() => setChoice("photo")} />
                )}
                {coverIds.map((id) => (
                  <CoverOption
                    key={id}
                    src={presetCover(id)}
                    label={coverNames[id]}
                    selected={choice === id}
                    busy={busy}
                    onChoose={() => setChoice(id)}
                  />
                ))}
              </div>
              <ProfileMediaActions busy={busy}>
                {(choice === "photo"
                  ? activeMode !== "CUSTOM"
                  : activeMode !== "PRESET" || choice !== selected) && (
                  <Action type="button" disabled={busy} onClick={saveSelection}>
                      Confirmar portada
                  </Action>
                )}
              </ProfileMediaActions>
            </>
          )}
          <div style={{ display: tab === "photo" ? undefined : "none" }}>
            <Upload
              kind="COVER"
              currentUrl={customUrl}
              deferSave
              existingSelected={choice === "photo"}
              onChooseExisting={() => setChoice("photo")}
              onSelectionPending={(pending) => {
                if (pending) {
                  if (!uploadPending.current) choiceBeforeUpload.current = choice;
                  uploadPending.current = true;
                  setChoice("photo");
                } else {
                  if (uploadPending.current) setChoice(choiceBeforeUpload.current);
                  uploadPending.current = false;
                }
              }}
              onRemoved={() => {
                uploadPending.current = false;
                setActiveMode("PRESET");
                setChoice(selected);
              }}
              onActivateExisting={
                activeMode === "PRESET"
                  ? async () => {
                      const r = await fetch("/api/profile/cover", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ useCover: true }),
                      });
                      if (!r.ok) throw Error("No pudimos seleccionar tu portada.");
                      setActiveMode("CUSTOM");
                      uploadPending.current = false;
                      router.refresh();
                      media?.saved();
                    }
                  : undefined
              }
              onUploaded={() => { setActiveMode("CUSTOM"); uploadPending.current = false; media?.saved(); }}
              onBusy={(value) => {
                setBusy(value);
                media?.busy(value);
              }}
            />
          </div>
          <p role="status">{message}</p>
          {!embedded && (
            <Action
              variant="secondary"
              disabled={busy}
              onClick={() => {
                setOpen(false);
                requestAnimationFrame(() =>
                  trigger.current?.focus({ preventScroll: true }),
                );
              }}
            >
              Cerrar selector
            </Action>
          )}
        </div>
      )}
    </section>
  );
}
