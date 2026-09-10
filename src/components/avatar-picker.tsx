"use client";
import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { avatarIds, presetAvatar, avatarNames } from "@/modules/auth/avatars";
import { Upload } from "./upload";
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
  const [tab, setTab] = useState(mode === "CUSTOM" ? "photo" : "preset");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  return (
    <section className="avatar-picker" aria-label="Imagen de tu perfil">
      {tab === "preset" && (
        <Image
          className="current-profile-avatar"
          src={
            mode === "CUSTOM" && photoUrl ? photoUrl : presetAvatar(selected)
          }
          width={144}
          height={144}
          alt="Tu avatar actual"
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
                className={
                  selected === id && mode === "PRESET" ? "selected" : ""
                }
                aria-pressed={selected === id && mode === "PRESET"}
                aria-label={`Elegir ${avatarNames[id]}`}
                disabled={busy}
                onClick={async () => {
                  setBusy(true);
                  setMessage("");
                  try {
                    const r = await fetch("/api/profile/avatar", {
                      method: "POST",
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify({ avatarPresetId: id }),
                    });
                    if (!r.ok) throw Error();
                    setMessage("Avatar actualizado.");
                    router.refresh();
                  } catch {
                    setMessage(
                      "No pudimos cambiar el avatar. Inténtalo de nuevo.",
                    );
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                <Image
                  src={presetAvatar(id)}
                  alt={avatarNames[id]}
                  width={108}
                  height={108}
                  sizes="(max-width:600px) 25vw, 108px"
                />
                <span>
                  {selected === id && mode === "PRESET"
                    ? `${avatarNames[id]} · Seleccionado`
                    : avatarNames[id]}
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <Upload kind="AVATAR" currentUrl={photoUrl} onBusy={setBusy} />
      )}
      <p role="status">{message}</p>
    </section>
  );
}
