"use client";
import { Action } from "./action";
import { useRef, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { avatarIds, presetAvatar, avatarNames } from "@/modules/auth/avatars";
import { Upload } from "./upload";
import { Photo } from "./photo";
import { ProfileMediaActions, useMediaDialog } from "./profile-media-dialog";
export function AvatarPicker({
  selected,
  mode,
  photoUrl,
}: {
  selected: string;
  mode: string;
  photoUrl: string;
}) {
  const router = useRouter();
  const media = useMediaDialog();
  const [activeMode, setActiveMode] = useState(mode);
  const [choice, setChoice] = useState(
    mode === "CUSTOM" && photoUrl ? "photo" : selected,
  );
  const choiceBeforeUpload = useRef(choice);
  const uploadPending = useRef(false);
  const [tab, setTab] = useState(
    mode === "CUSTOM" && photoUrl ? "photo" : "preset",
  );
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <section className="profile-media-picker avatar-picker" aria-label="Imagen de tu perfil">
      <div className="avatar-tabs">
        <button
          type="button"
          disabled={busy}
          className="tab-action"
          aria-pressed={tab === "preset"}
          onClick={() => setTab("preset")}
        >
          Elegir avatar
        </button>
        <button
          type="button"
          className="tab-action"
          disabled={busy}
          aria-pressed={tab === "photo"}
          onClick={() => setTab("photo")}
        >
          Subir mi foto
        </button>
      </div>
      {tab === "preset" && (
        <>
          <p>Elige el avatar que quieres mostrar en tu perfil.</p>
          <div className="avatar-grid">
            {photoUrl && (
              <button
                type="button"
                className={`image-action own-photo-option${choice === "photo" ? " selected" : ""}`}
                aria-pressed={choice === "photo"}
                aria-label="Seleccionar Tu foto"
                disabled={busy}
                onClick={() => setChoice("photo")}
              >
                <Photo src={photoUrl} alt="" width={108} height={108} priority sizes="108px" />
                <span>Tu foto</span>
                {choice === "photo" && (
                  <Check className="media-selected-mark" size={16} aria-hidden="true" />
                )}
              </button>
            )}
            {avatarIds.map((id) => (
              <button
                type="button"
                key={id}
                className={`image-action${choice === id ? " selected" : ""}`}
                aria-pressed={choice === id}
                aria-label={`Elegir ${avatarNames[id]}`}
                disabled={busy}
                onClick={() => setChoice(id)}
              >
                <Image
                  src={presetAvatar(id)}
                  alt={avatarNames[id]}
                  width={108}
                  height={108}
                  sizes="(max-width:600px) 25vw, 108px"
                />
                <span>{avatarNames[id]}</span>
                {choice === id && (
                  <Check
                    className="media-selected-mark"
                    size={16}
                    aria-hidden="true"
                  />
                )}
              </button>
            ))}
          </div>
          <ProfileMediaActions busy={busy}>
            {(choice === "photo"
              ? activeMode !== "CUSTOM"
              : activeMode !== "PRESET" || choice !== selected) && (
                <Action
                  type="button"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    media?.busy(true);
                    setMessage("");
                    try {
                      const r = await fetch("/api/profile/avatar", {
                        method: "POST",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify(
                          choice === "photo"
                            ? { usePhoto: true }
                            : { avatarPresetId: choice },
                        ),
                      });
                      if (!r.ok) throw Error();
                      setActiveMode(choice === "photo" ? "CUSTOM" : "PRESET");
                      choiceBeforeUpload.current = choice;
                      uploadPending.current = false;
                      setMessage("Avatar actualizado.");
                      router.refresh();
                      media?.saved();
                    } catch {
                      setMessage(
                        "No pudimos cambiar el avatar. Inténtalo de nuevo.",
                      );
                    } finally {
                      setBusy(false);
                      media?.busy(false);
                    }
                  }}
                >
                  Confirmar avatar
                </Action>
              )}
          </ProfileMediaActions>
        </>
      )}
          <div style={{ display: tab === "photo" ? undefined : "none" }}>
        <Upload
          kind="AVATAR"
          currentUrl={photoUrl}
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
                  const r = await fetch("/api/profile/avatar", {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ usePhoto: true }),
                  });
                  if (!r.ok) throw Error("No pudimos seleccionar tu foto.");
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
    </section>
  );
}
