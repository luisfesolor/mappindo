"use client";
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { avatarIds, presetAvatar, avatarNames } from "@/modules/auth/avatars";
import { Upload } from "./upload";
import { useMediaDialog } from "./profile-media-dialog";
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
  const [pending, setPending] = useState(selected);
  const [tab, setTab] = useState(mode === "CUSTOM" ? "photo" : "preset");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <section className="avatar-picker" aria-label="Imagen de tu perfil">
      {tab === "preset" && (
        <Image
          className="current-profile-avatar"
          src={presetAvatar(pending)}
          width={144}
          height={144}
          alt="Vista previa del avatar seleccionado"
        />
      )}
      <div className="avatar-tabs">
        <button
          type="button"
          disabled={busy}
          className="secondary"
          aria-pressed={tab === "preset"}
          onClick={() => setTab("preset")}
        >
          Elegir avatar
        </button>
        <button
          type="button"
          className={tab === "photo" ? "" : "secondary"}
          disabled={busy}
          aria-pressed={tab === "photo"}
          onClick={() => setTab("photo")}
        >
          {mode === "CUSTOM" ? "Cambiar foto" : "Subir mi foto"}
        </button>
      </div>
      {tab === "preset" ? (
        <>
          <p>Elige el avatar que quieres mostrar en tu perfil.</p>
          <div className="avatar-grid">
            {avatarIds.map((id) => (
              <button
                type="button"
                key={id}
                className={pending === id ? "selected" : ""}
                aria-pressed={pending === id}
                aria-label={`Elegir ${avatarNames[id]}`}
                disabled={busy}
                onClick={() => setPending(id)}
              >
                <Image
                  src={presetAvatar(id)}
                  alt={avatarNames[id]}
                  width={108}
                  height={108}
                  sizes="(max-width:600px) 25vw, 108px"
                />
                <span>
                  {avatarNames[id]}
                  {pending === id ? " · Seleccionado" : ""}
                </span>
              </button>
            ))}
          </div>
          <button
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
                  body: JSON.stringify({ avatarPresetId: pending }),
                });
                if (!r.ok) throw Error();
                setMessage("Avatar actualizado.");
                router.refresh();
                media?.saved();
              } catch {
                setMessage("No pudimos cambiar el avatar. Inténtalo de nuevo.");
              } finally {
                setBusy(false);
                media?.busy(false);
              }
            }}
          >
            Guardar foto
          </button>
        </>
      ) : (
        <Upload
          kind="AVATAR"
          currentUrl={photoUrl}
          deferSave
          onUploaded={() => media?.saved()}
          onBusy={(value) => {
            setBusy(value);
            media?.busy(value);
          }}
        />
      )}
      <p role="status">{message}</p>
    </section>
  );
}
