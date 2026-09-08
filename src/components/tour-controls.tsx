"use client";
import { useState } from "react";
export function TourControls({
  duration = 60,
  price = 0,
  min = 1,
  max = 6,
}: {
  duration?: number;
  price?: number;
  min?: number;
  max?: number;
}) {
  const presets = [30, 60, 120, 180];
  const [minutes, setMinutes] = useState(duration);
  const [custom, setCustom] = useState(!presets.includes(duration));
  const [amount, setAmount] = useState(price ? String(price) : "");
  const [minimum, setMinimum] = useState(min);
  const [maximum, setMaximum] = useState(max);
  return (
    <div className="tour-controls">
      <fieldset>
        <legend>¿Cuánto dura el plan?</legend>
        <div className="duration-options">
          {presets.map((n, i) => (
            <label
              key={n}
              className={!custom && minutes === n ? "selected" : ""}
            >
              <input
                type="radio"
                name="durationChoice"
                checked={!custom && minutes === n}
                onChange={() => {
                  setCustom(false);
                  setMinutes(n);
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
                setMinutes(240);
              }}
            />
            <strong>
              {custom && minutes <= 180 ? "Otra duración" : "Más de 3 horas"}
            </strong>
            <span>Duración personalizada</span>
          </label>
        </div>
        {custom && (
          <label>
            Duración total en minutos
            <input
              type="text"
              inputMode="numeric"
              pattern="[0-9]+"
              required
              value={minutes || ""}
              onChange={(e) =>
                setMinutes(Number(e.target.value.replace(/\D/g, "")))
              }
              maxLength={4}
            />
            <small>
              Entre 15 y 1.440 minutos. Por ejemplo, 240 minutos son 4 horas.
            </small>
          </label>
        )}
        <input type="hidden" name="durationMinutes" value={minutes} />
      </fieldset>
      <label>
        Precio por persona · COP
        <div className="money-input">
          <span>$</span>
          <input
            type="text"
            inputMode="numeric"
            aria-label="Precio por persona en pesos colombianos"
            value={amount ? Number(amount).toLocaleString("es-CO") : ""}
            placeholder="200.000"
            required
            maxLength={14}
            onChange={(e) =>
              setAmount(e.target.value.replace(/\D/g, "").slice(0, 8))
            }
          />
          <span>COP</span>
        </div>
        <small>Sin decimales. Entre $1.000 y $10.000.000 por persona.</small>
        <input type="hidden" name="priceCop" value={amount} />
      </label>
      <fieldset>
        <legend>¿Cuántas personas pueden participar?</legend>
        <p>
          De {minimum} a {maximum} personas
        </p>
        <div className="capacity-controls">
          <label>
            Mínimo
            <select
              name="minGuests"
              value={minimum}
              onChange={(e) => {
                const n = Number(e.target.value);
                setMinimum(n);
                if (n > maximum) setMaximum(n);
              }}
            >
              {Array.from({ length: 50 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "persona" : "personas"}
                </option>
              ))}
            </select>
          </label>
          <span aria-hidden="true">—</span>
          <label>
            Máximo
            <select
              name="maxGuests"
              value={maximum}
              onChange={(e) => {
                const n = Number(e.target.value);
                setMaximum(n);
                if (n < minimum) setMinimum(n);
              }}
            >
              {Array.from({ length: 50 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? "persona" : "personas"}
                </option>
              ))}
            </select>
          </label>
        </div>
        <small>
          1–20 personas o grupos mayores, hasta 50. El mínimo nunca supera al
          máximo.
        </small>
      </fieldset>
    </div>
  );
}
