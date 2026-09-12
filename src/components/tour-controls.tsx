"use client";
import { useState, type CSSProperties } from "react";
import { Check } from "lucide-react";
import styles from "./plan-studio.module.css";
import { groupRange } from "@/modules/tours/wizard";
export function DurationControl({
  value,
  onChange,
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  const presets = [30, 60, 120, 180];
  const [custom, setCustom] = useState(!presets.includes(value));
  return (
    <fieldset>
      <legend>¿Cuánto dura el plan?</legend>
      <div className="duration-options">
        {presets.map((n, i) => (
          <label key={n} className={!custom && value === n ? "selected" : ""}>
            <input
              type="radio"
              name="durationChoice"
              checked={!custom && value === n}
              onChange={() => {
                setCustom(false);
                onChange(n);
              }}
            />
            <Check
              className={styles.choiceCheck}
              size={16}
              aria-hidden="true"
            />
            <strong>{n} min</strong>
            <span>{["Media hora", "1 hora", "2 horas", "3 horas"][i]}</span>
          </label>
        ))}
        <label className={custom ? "selected" : ""}>
          <input
            type="radio"
            name="durationChoice"
            checked={custom}
            onChange={() => {
              setCustom(true);
              onChange(240);
            }}
          />
          <Check className={styles.choiceCheck} size={16} aria-hidden="true" />
          <strong>
            {custom && value <= 180 ? "Otra duración" : "Más de 3 horas"}
          </strong>
          <span>A tu ritmo</span>
        </label>
      </div>
      {custom && (
        <label>
          Duración total en minutos
          <input
            type="text"
            inputMode="numeric"
            value={value || ""}
            maxLength={4}
            onChange={(e) =>
              onChange(Number(e.target.value.replace(/\D/g, "")))
            }
          />
          <small>Entre 15 y 1.440 minutos.</small>
        </label>
      )}
    </fieldset>
  );
}
export function PriceControl({
  value,
  onChange,
  error = false,
}: {
  value: number;
  onChange: (n: number) => void;
  error?: boolean;
}) {
  return (
    <label>
      Precio por persona
      <div className="money-input">
        <span>$</span>
        <input
          aria-label="Precio por persona en pesos colombianos"
          aria-invalid={error || undefined}
          aria-describedby={error ? "builder-error" : undefined}
          type="text"
          inputMode="numeric"
          value={value ? value.toLocaleString("es-CO") : ""}
          placeholder="85.000"
          maxLength={14}
          onChange={(e) =>
            onChange(Number(e.target.value.replace(/\D/g, "").slice(0, 8)))
          }
        />
        <span>COP</span>
      </div>
      <small>COP por persona · sin decimales.</small>
    </label>
  );
}
export function GroupControl({
  min,
  max,
  onChange,
}: {
  min: number;
  max: number;
  onChange: (v: { minGuests: number; maxGuests: number }) => void;
}) {
  return (
    <fieldset className="group-sliders">
      <legend>¿Cuántos viajeros puede recibir este plan?</legend>
      <p className="group-summary" aria-live="polite">
        De <strong>{min}</strong> a <strong>{max}</strong> viajeros
      </p>
      <div
        className={styles.capacityRange}
        style={
          {
            "--range-start": ((min - 1) / 49) * 100 + "%",
            "--range-end": ((max - 1) / 49) * 100 + "%",
          } as CSSProperties
        }
      >
        <div className={styles.capacityTrack} aria-hidden="true" />
        {(["min", "max"] as const).map((which) => (
          <input
            key={which}
            aria-label={
              which === "min" ? "Mínimo de viajeros" : "Máximo de viajeros"
            }
            type="range"
            min={1}
            max={50}
            step={1}
            value={which === "min" ? min : max}
            aria-valuetext={(which === "min" ? min : max) + " viajeros"}
            onChange={(e) =>
              onChange(groupRange(min, max, which, Number(e.target.value)))
            }
          />
        ))}
      </div>
      <div className="range-ends">
        <span>1 viajero</span>
        <span>50 viajeros</span>
      </div>
      <div className="columns">
        {(["min", "max"] as const).map((which) => (
          <label key={which}>
            {which === "min" ? "Mínimo del grupo" : "Máximo del grupo"}
            <input
              type="number"
              inputMode="numeric"
              min={1}
              max={50}
              step={1}
              value={which === "min" ? min : max}
              onChange={(e) =>
                onChange(
                  groupRange(min, max, which, Number(e.target.value) || 1),
                )
              }
            />
          </label>
        ))}
      </div>
      <small>
        El mínimo nunca supera al máximo. También puedes escribir ambos valores.
      </small>
    </fieldset>
  );
}
