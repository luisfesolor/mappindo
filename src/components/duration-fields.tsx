"use client";

import { useId } from "react";

/** Storage and server validation keep their existing integer-minute contract. */
export function DurationFields({ value, onChange, label = "Duración", minimum = 0 }: {
  value: number; onChange: (minutes: number) => void; label?: string; minimum?: number;
}) {
  const id = useId();
  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  return <div role="group" aria-labelledby={`${id}-label`} aria-describedby={`${id}-help`}>
    <p id={`${id}-label`}>{label}</p>
    <div className="duration-fields">
      <label htmlFor={`${id}-hours`}>Horas
        <input id={`${id}-hours`} type="number" inputMode="numeric" min={0} max={24} step={1}
          value={hours} onChange={(event) => onChange(Number(event.target.value) * 60 + minutes)} />
      </label>
      <label htmlFor={`${id}-minutes`}>Minutos
        <input id={`${id}-minutes`} type="number" inputMode="numeric" min={0} max={59} step={1}
          value={minutes} onChange={(event) => onChange(hours * 60 + Number(event.target.value))} />
      </label>
    </div>
    <small id={`${id}-help`}>{minimum ? `Mínimo ${minimum} minutos. ` : ""}Máximo 24 horas en total.</small>
  </div>;
}
