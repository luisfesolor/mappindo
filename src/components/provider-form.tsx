"use client";
import { Action } from "@/components/action";
import { Language } from "./languages";
import { MappindoSelect } from "./mappindo-select";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { languages } from "@/modules/providers/schema";
type Values = {
  displayName: string;
  city: string;
  bio: string;
  type: "LOCAL_HOST" | "PROFESSIONAL_GUIDE";
  languages: string[];
};
import { safeReturnTo } from "@/modules/auth/return-to";
export function ProviderForm({
  initial,
  returnTo = "/provider",
  availableTypes = ["LOCAL_HOST", "PROFESSIONAL_GUIDE"],
}: {
  initial?: Values;
  returnTo?: string;
  availableTypes?: Values["type"][];
}) {
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack panel provider-details-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const f = new FormData(e.currentTarget);
        try {
          const r = await fetch("/api/provider", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              displayName: f.get("displayName"),
              city: f.get("city"),
              bio: f.get("bio"),
              type: f.get("type"),
              languages: f.getAll("languages"),
            }),
          });
          const data = await r.json();
          if (!r.ok) setMessage(data.error);
          else {
            router.replace(safeReturnTo(returnTo, "/provider"));
            router.refresh();
            setMessage("Perfil guardado.");
          }
        } catch {
          setMessage("No pudimos guardar. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <fieldset className="profile-form-group profile-identity-fields">
        <legend>Tu identidad local</legend>
        <p>Así te conocerán los viajeros.</p>
        <label>
          Nombre público
          <input
            name="displayName"
            required
            defaultValue={initial?.displayName}
            minLength={2}
            maxLength={80}
          />
        </label>

        <label>
          Ciudad
          <input
            name="city"
            required
            defaultValue={initial?.city}
            maxLength={100}
          />
        </label>
        {initial ? (
          <div className="profile-type-info">
            <span>Tipo de perfil</span>
            <strong>
              {initial.type === "PROFESSIONAL_GUIDE"
                ? "Guía profesional"
                : "Anfitrión local"}
            </strong>
            <input type="hidden" name="type" value={initial.type} />
            <small>
              Para cambiar tu tipo de perfil, solicita una revisión al equipo de
              Mappindo.
            </small>
          </div>
        ) : availableTypes.length === 1 ? (
          <div className="profile-type-info">
            <span>Tipo de perfil</span>
            <strong>{availableTypes[0] === "LOCAL_HOST" ? "Anfitrión local" : "Guía profesional"}</strong>
            <input type="hidden" name="type" value={availableTypes[0]} />
          </div>
        ) : (
          <MappindoSelect label="Tipo de perfil" name="type" defaultValue={availableTypes[0]} options={[
            { value: "LOCAL_HOST", label: "Anfitrión local" },
            { value: "PROFESSIONAL_GUIDE", label: "Guía profesional" },
          ].filter((option) => availableTypes.includes(option.value as Values["type"]))} />
        )}
      </fieldset>
      <fieldset className="profile-form-group">
        <legend>Lo que te hace único</legend>
        <label>
          Cuéntanos sobre ti · opcional
          <textarea name="bio" maxLength={2000} defaultValue={initial?.bio} />
        </label>
      </fieldset>
      <fieldset className="profile-form-group">
        <legend>Idiomas que manejas</legend>
        <div className="profile-language-choices">
          {languages.map((l) => (
            <label className="inline" key={l}>
              <input
                type="checkbox"
                name="languages"
                value={l}
                defaultChecked={initial?.languages.includes(l) ?? l === "es"}
              />
              <Language code={l} fullName />
            </label>
          ))}
        </div>
      </fieldset>
      <Action variant="primary" disabled={busy}>
        {busy
          ? "Guardando…"
          : initial
            ? "Guardar mi perfil"
            : "Crear mi perfil"}
      </Action>
      <p role="status">{message}</p>
    </form>
  );
}
