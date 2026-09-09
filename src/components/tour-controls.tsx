"use client";
import { useState } from "react";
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
}: {
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <label>
      Precio por persona
      <div className="money-input">
        <span>$</span>
        <input
          aria-label="Precio por persona en pesos colombianos"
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
  const upper = Math.max(20, min, max);
  return (
    <fieldset className="group-sliders">
      <legend>¿Cuántas personas te acompañan?</legend>
      <p className="group-summary" aria-live="polite">
        De <strong>{min}</strong> a <strong>{max}</strong> personas
      </p>
      {(["min", "max"] as const).map((which) => (
        <label key={which}>
          {which === "min" ? "Mínimo de personas" : "Máximo de personas"}
          <input
            type="range"
            min={1}
            max={upper}
            step={1}
            value={which === "min" ? min : max}
            aria-valuetext={`${which === "min" ? min : max} personas`}
            onChange={(e) =>
              onChange(groupRange(min, max, which, Number(e.target.value)))
            }
          />
          <span className="range-ends">
            <span>1</span>
            <span>{upper === 20 ? "20+" : upper}</span>
          </span>
        </label>
      ))}
      <details>
        <summary>¿Un grupo de más de 20?</summary>
        <div className="columns">
          {(["min", "max"] as const).map((which) => (
            <label key={which}>
              {which === "min"
                ? "Mínimo del grupo grande"
                : "Máximo del grupo grande"}
              <input
                inputMode="numeric"
                type="text"
                value={which === "min" ? min : max}
                maxLength={2}
                onChange={(e) =>
                  onChange(
                    groupRange(
                      min,
                      max,
                      which,
                      Number(e.target.value.replace(/\D/g, "")) || 1,
                    ),
                  )
                }
              />
            </label>
          ))}
        </div>
        <small>Hasta 50 personas.</small>
      </details>
    </fieldset>
  );
}
