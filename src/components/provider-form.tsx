"use client";
import { useState } from "react";
import { languages } from "@/modules/providers/schema";
type Values = {
  displayName: string;
  city: string;
  bio: string;
  type: "LOCAL_HOST" | "PROFESSIONAL_GUIDE";
  languages: string[];
};
export function ProviderForm({ initial }: { initial?: Values }) {
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="stack panel"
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
          else window.location.reload();
        } catch {
          setMessage("No pudimos guardar. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
        }
      }}
    >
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
      <label>
        Cómo quieres compartir tu conocimiento
        <select name="type" defaultValue={initial?.type ?? "LOCAL_HOST"}>
          <option value="LOCAL_HOST">Anfitrión local</option>
          <option value="PROFESSIONAL_GUIDE">Guía profesional</option>
        </select>
      </label>
      <label>
        Cuéntanos sobre ti
        <textarea
          name="bio"
          required
          minLength={40}
          maxLength={2000}
          defaultValue={initial?.bio}
        />
      </label>
      <fieldset>
        <legend>Idiomas</legend>
        {languages.map((l) => (
          <label className="inline" key={l}>
            <input
              type="checkbox"
              name="languages"
              value={l}
              defaultChecked={initial?.languages.includes(l) ?? l === "es"}
            />
            {l.toUpperCase()}
          </label>
        ))}
      </fieldset>
      <button disabled={busy}>
        {busy ? "Guardando…" : "Guardar mi perfil"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
