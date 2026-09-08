"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { RouteMap } from "./route-map";
import type { StopInput, TourInput } from "@/modules/tours/schema";
import { languages } from "@/modules/providers/schema";
const blank: StopInput = {
  name: "",
  description: "",
  durationMinutes: 15,
  latitude: 4.711,
  longitude: -74.0721,
};
export function TourBuilder({
  initial,
  id,
}: {
  initial?: TourInput;
  id?: string;
}) {
  const [stops, setStops] = useState<StopInput[]>(
    initial?.stops ?? [{ ...blank }],
  );
  const [active, setActive] = useState(0);
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  function change(i: number, key: keyof StopInput, value: string | number) {
    setStops((old) =>
      old.map((s, n) => (n === i ? { ...s, [key]: value } : s)),
    );
  }
  const numeric = ["durationMinutes", "priceCop", "minGuests", "maxGuests"];
  return (
    <form
      className="stack"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setMessage("");
        const f = new FormData(e.currentTarget);
        const data: Record<string, unknown> = Object.fromEntries(f);
        for (const key of numeric) data[key] = Number(data[key]);
        data.languages = f.getAll("languages");
        data.stops = stops;
        try {
          const r = await fetch(id ? `/api/tours/${id}` : "/api/tours", {
            method: id ? "PUT" : "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          });
          const result = await r.json();
          if (!r.ok) setMessage(result.error);
          else router.push(`/provider/experiences/${result.id}`);
        } catch {
          setMessage("No pudimos guardar. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <section className="panel stack">
        <p className="eyebrow">01 · La experiencia</p>
        <label>
          Nombre
          <input
            name="name"
            required
            minLength={8}
            maxLength={120}
            defaultValue={initial?.name}
          />
        </label>
        <div className="columns">
          <label>
            Ciudad
            <input
              name="city"
              required
              maxLength={100}
              defaultValue={initial?.city}
            />
          </label>
          <label>
            Categoría
            <select
              name="categoryId"
              defaultValue={initial?.categoryId ?? "culture"}
            >
              <option value="culture">Cultura e historia</option>
              <option value="food">Gastronomía</option>
              <option value="nature">Naturaleza</option>
              <option value="art">Arte y creatividad</option>
            </select>
          </label>
        </div>
        <label>
          Descripción
          <textarea
            name="description"
            required
            minLength={80}
            maxLength={10000}
            defaultValue={initial?.description}
          />
        </label>
        <div className="columns">
          {[
            ["durationMinutes", "Duración en minutos", 15, 1440],
            ["priceCop", "Precio por persona · COP", 1000, 10000000],
            ["minGuests", "Mínimo de personas", 1, 50],
            ["maxGuests", "Máximo de personas", 1, 50],
          ].map(([key, label, min, max]) => (
            <label key={key}>
              {label}
              <input
                type="number"
                name={String(key)}
                required
                min={Number(min)}
                max={Number(max)}
                step="1"
                defaultValue={
                  initial?.[key as keyof TourInput] as number | undefined
                }
              />
            </label>
          ))}
        </div>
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
      </section>
      <section className="panel stack">
        <p className="eyebrow">02 · El recorrido</p>
        <h2>Cada parada tiene una historia.</h2>
        <p>
          La primera parada es el punto de encuentro. Selecciona una parada y
          toca el mapa para ubicarla, o escribe sus coordenadas.
        </p>
        <RouteMap
          stops={stops}
          onSelect={(latitude, longitude) =>
            setStops((old) =>
              old.map((s, i) =>
                i === active ? { ...s, latitude, longitude } : s,
              ),
            )
          }
        />
        {stops.map((s, i) => (
          <fieldset className="stop" key={i}>
            <legend>
              {i + 1}. {i === 0 ? "Punto de encuentro" : "Parada"}
            </legend>
            <button
              type="button"
              className="secondary"
              aria-pressed={active === i}
              onClick={() => setActive(i)}
            >
              {active === i ? "Seleccionada en el mapa" : "Ubicar en el mapa"}
            </button>
            <label>
              Nombre
              <input
                required
                value={s.name}
                maxLength={100}
                onChange={(e) => change(i, "name", e.target.value)}
              />
            </label>
            <label>
              Descripción
              <textarea
                value={s.description}
                maxLength={1000}
                onChange={(e) => change(i, "description", e.target.value)}
              />
            </label>
            <div className="columns">
              {(["latitude", "longitude", "durationMinutes"] as const).map(
                (k) => (
                  <label key={k}>
                    {
                      {
                        latitude: "Latitud",
                        longitude: "Longitud",
                        durationMinutes: "Minutos",
                      }[k]
                    }
                    <input
                      type="number"
                      required
                      step={k === "durationMinutes" ? 1 : "any"}
                      min={
                        k === "latitude" ? -90 : k === "longitude" ? -180 : 0
                      }
                      max={
                        k === "latitude" ? 90 : k === "longitude" ? 180 : 1440
                      }
                      value={s[k]}
                      onChange={(e) => change(i, k, Number(e.target.value))}
                    />
                  </label>
                ),
              )}
            </div>
            <div className="inline">
              <button
                type="button"
                className="secondary"
                disabled={i === 0}
                onClick={() => {
                  const next = [...stops];
                  [next[i - 1], next[i]] = [next[i], next[i - 1]];
                  setStops(next);
                  setActive(i - 1);
                }}
              >
                Subir
              </button>
              <button
                type="button"
                className="secondary"
                disabled={stops.length === 1}
                onClick={() => {
                  setStops(stops.filter((_, n) => n !== i));
                  setActive(0);
                }}
              >
                Eliminar
              </button>
            </div>
          </fieldset>
        ))}
        <button
          type="button"
          className="secondary"
          disabled={stops.length >= 30}
          onClick={() => setStops([...stops, { ...blank }])}
        >
          Añadir parada
        </button>
      </section>
      <section className="panel stack">
        <p className="eyebrow">03 · Información para el viajero</p>
        {[
          ["includes", "Qué incluye"],
          ["excludes", "Qué no incluye"],
          ["recommendations", "Recomendaciones"],
          ["cancellationPolicy", "Política de cancelación"],
        ].map(([key, label]) => (
          <label key={key}>
            {label}
            <textarea
              name={key}
              required={key !== "recommendations"}
              minLength={key === "cancellationPolicy" ? 20 : 2}
              maxLength={2000}
              defaultValue={
                initial?.[key as keyof TourInput] as string | undefined
              }
            />
          </label>
        ))}
      </section>
      <p>
        Guardar cambios devuelve la experiencia a borrador. Podrás revisar las
        fotos y volver a publicarla.
      </p>
      <button disabled={busy}>
        {busy ? "Guardando…" : "Guardar borrador"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
