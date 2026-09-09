"use client";
import { useRouter } from "next/navigation";
import { Language } from "./languages";
import { useState } from "react";
import { TourControls } from "./tour-controls";
import { Upload } from "./upload";
import { RouteMap } from "./route-map";
import type { StopInput, TourInput } from "@/modules/tours/schema";
import { languages } from "@/modules/providers/schema";
import { categoryIds, categoryLabels } from "@/modules/tours/categories";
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
  coverUrl,
}: {
  initial?: TourInput;
  id?: string;
  coverUrl?: string;
}) {
  const [stops, setStops] = useState<StopInput[]>(
    initial?.stops ?? [{ ...blank }],
  );
  const [active, setActive] = useState(0);
  const router = useRouter();
  const [message, setMessage] = useState("");
  const [uploading, setUploading] = useState(false);
  const [coverUploadId, setCoverUploadId] = useState("");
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
        delete data.durationChoice;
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
          else {
            router.push(`/provider/experiences/${result.id}?saved=1`);
            router.refresh();
            setMessage("Borrador guardado.");
          }
        } catch {
          setMessage("No pudimos guardar. Inténtalo de nuevo.");
        } finally {
          setBusy(false);
        }
      }}
    >
      <section className="panel stack">
        <p className="eyebrow">01 · El plan</p>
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
              {categoryIds.map((category) => (
                <option key={category} value={category}>
                  {categoryLabels[category]}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label>
          Barrio o zona
          <input
            name="area"
            maxLength={100}
            defaultValue={initial?.area}
            placeholder="Por ejemplo, La Candelaria"
          />
        </label>

        <Upload
          kind="PHOTO"
          tourId={id}
          currentUrl={coverUrl}
          onBusy={setUploading}
          onUploaded={(uploadId) => setCoverUploadId(uploadId)}
        />
        <input type="hidden" name="coverUploadId" value={coverUploadId} />
        <label>
          Descripción
          <textarea
            name="description"
            required
            placeholder="Sé lo más específico posible"
            maxLength={10000}
            defaultValue={initial?.description}
          />
        </label>
        <TourControls
          duration={initial?.durationMinutes}
          price={initial?.priceCop}
          min={initial?.minGuests}
          max={initial?.maxGuests}
        />
        <fieldset>
          <legend>Idiomas del plan</legend>
          {languages.map((l) => (
            <label className="inline" key={l}>
              <input
                type="checkbox"
                name="languages"
                value={l}
                defaultChecked={initial?.languages.includes(l) ?? l === "es"}
              />
              <Language code={l} />
            </label>
          ))}
        </fieldset>
      </section>
      <section className="panel stack">
        <p className="eyebrow">02 · El recorrido</p>
        <h2>Define el punto de encuentro y las paradas.</h2>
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
                disabled={i === stops.length - 1}
                onClick={() => {
                  const next = [...stops];
                  [next[i], next[i + 1]] = [next[i + 1], next[i]];
                  setStops(next);
                  setActive(i + 1);
                }}
              >
                Bajar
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
              placeholder={
                key === "cancellationPolicy"
                  ? "Explica cuándo y cómo se puede cancelar"
                  : "Sé lo más específico posible"
              }
              maxLength={2000}
              defaultValue={
                initial?.[key as keyof TourInput] as string | undefined
              }
            />
          </label>
        ))}
      </section>
      <p>
        Guardar cambios devuelve el plan a borrador. Podrás revisar las fotos y
        volver a publicarlo.
      </p>
      <button disabled={busy || uploading}>
        {busy ? "Guardando…" : "Guardar borrador"}
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
