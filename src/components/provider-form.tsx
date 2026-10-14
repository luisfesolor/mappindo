"use client";
import { Action } from "@/components/action";
import { Language } from "./languages";
import { MappindoSelect } from "./mappindo-select";
import { useId, useState } from "react";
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
  selectPortalContainer,
  onBusyChange,
  onSuccess,
}: {
  initial?: Values;
  returnTo?: string;
  availableTypes?: Values["type"][];
  selectPortalContainer?: HTMLElement | null;
  onBusyChange?: (busy: boolean) => void;
  onSuccess?: () => void;
}) {
  const router = useRouter();
  const sectionId = useId();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [profileType, setProfileType] = useState<Values["type"]>(initial?.type ?? availableTypes[0] ?? "LOCAL_HOST");
  return (
    <form
      className="stack panel provider-details-form"
      aria-label={
        initial
          ? "Editar perfil de guía o anfitrión"
          : "Alta de guía o anfitrión"
      }
      onSubmit={async (e) => {
        e.preventDefault();
        if (busy) return;
        setMessage("");
        setBusy(true);
        onBusyChange?.(true);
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
            if (onSuccess) onSuccess();
            else { router.replace(safeReturnTo(returnTo, "/provider")); router.refresh(); }
            setMessage("Perfil guardado.");
          }
        } catch {
          setMessage("No pudimos guardar. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
          onBusyChange?.(false);
        }
      }}
    >
      <section className="profile-form-group profile-identity-fields" aria-labelledby={`${sectionId}-identity`}>
        <h3 id={`${sectionId}-identity`}>Tu identidad local</h3>
        <p className="profile-form-helper">Así te conocerán los viajeros.</p>
        <label>
          Nombre público
          <input
            name="displayName"
            required
            defaultValue={initial?.displayName}
            minLength={2}
            maxLength={80}
            autoComplete="name"
            aria-describedby={`${sectionId}-name-help`}
          />
          <small id={`${sectionId}-name-help`}>Escribe tu nombre. Así te verán otras personas en Mappindo.</small>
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
            <strong>
              {availableTypes[0] === "LOCAL_HOST"
                ? "Anfitrión local"
                : "Guía profesional"}
            </strong>
            <input type="hidden" name="type" value={availableTypes[0]} />
          </div>
        ) : (
          <MappindoSelect
            label="Tipo de perfil"
            name="type"
            defaultValue={availableTypes[0]}
            portalContainer={selectPortalContainer}
            onValueChange={(value) => setProfileType(value as Values["type"])}
            options={[
              { value: "LOCAL_HOST", label: "Anfitrión local" },
              { value: "PROFESSIONAL_GUIDE", label: "Guía profesional" },
            ].filter((option) =>
              availableTypes.includes(option.value as Values["type"]),
            )}
          />
        )}
        {profileType === "PROFESSIONAL_GUIDE" && (
          <p className="profile-type-help">Validaremos tu acreditación para otorgarte el distintivo de guía profesional verificado. No es necesaria para publicar planes.</p>
        )}
      </section>
      <section className="profile-form-group" aria-labelledby={`${sectionId}-about`}>
        <h3 id={`${sectionId}-about`}>Sobre ti</h3>
        <label>
          Cuéntanos sobre ti · opcional
          <textarea name="bio" maxLength={2000} defaultValue={initial?.bio} />
        </label>
      </section>
      <section className="profile-form-group" aria-labelledby={`${sectionId}-languages`}>
        <h3 id={`${sectionId}-languages`}>Idiomas</h3>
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
      </section>
      <Action variant={initial ? "secondary" : "primary"} disabled={busy}>
        {busy
          ? "Guardando…"
          : initial
            ? "Guardar mi perfil"
            : "Crear mi perfil"}
      </Action>
      {message && <p role="status">{message}</p>}
    </form>
  );
}
