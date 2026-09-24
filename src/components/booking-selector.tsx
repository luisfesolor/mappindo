"use client";
import { Action } from "./action";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { departureDate, money } from "@/modules/bookings/domain";
import { loginPath } from "@/modules/auth/return-to";
import styles from "./booking.module.css";
export type AvailableDeparture = {
  id: string;
  startsAt: string;
  timezone: string;
  capacity: number;
  reservedSeats: number;
};
export function BookingSelector({
  departures,
  minGuests,
  maxGuests,
  priceCop,
  authenticated,
  planPath,
  riskDocumentVersionId,
}: {
  departures: AvailableDeparture[];
  minGuests: number;
  maxGuests: number;
  priceCop: number;
  authenticated: boolean;
  planPath: string;
  riskDocumentVersionId: string | null;
}) {
  const router = useRouter();
  const [selected, setSelected] = useState(departures[0]?.id ?? "");
  const [guests, setGuests] = useState(minGuests);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const d = departures.find((row) => row.id === selected);
  const limit = d ? Math.min(maxGuests, d.capacity - d.reservedSeats) : 0;
  if (!departures.length)
    return (
      <div className={styles.form} id="reservar">
        <h2>Próximas fechas</h2>
        <p>
          Aún no hay fechas con cupos disponibles. Guarda este plan para
          consultarlo más adelante.
        </p>
      </div>
    );
  return (
    <form
      id="reservar"
      className={styles.form}
      onSubmit={async (e) => {
        e.preventDefault();
        if (!authenticated) {
          router.push(loginPath(`${planPath}#reservar`));
          return;
        }
        setBusy(true);
        setError("");
        try {
          const response = await fetch("/api/bookings", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ departureId: selected, guests, riskDocumentVersionId, acceptRiskAcknowledgement: true }),
          });
          const data = await response.json();
          if (response.status === 401) {
            router.push(loginPath(`${planPath}#reservar`));
            return;
          }
          if (!response.ok)
            throw Error(data.error || "No pudimos confirmar tu reserva.");
          router.push(`/bookings/${data.id}`);
          router.refresh();
        } catch (err) {
          setError(err instanceof Error ? err.message : "Inténtalo de nuevo.");
          setBusy(false);
        }
      }}
    >
      <h2>Reserva tu lugar</h2>
      <label>
        Fecha y hora
        <select
          disabled={busy}
          value={selected}
          onChange={(e) => {
            setSelected(e.target.value);
            setGuests(minGuests);
          }}
        >
          {departures.map((row) => (
            <option key={row.id} value={row.id}>
              {departureDate(row.startsAt, row.timezone)}
            </option>
          ))}
        </select>
      </label>
      {d && (
        <small className={styles.selectedDate}>
          {departureDate(d.startsAt, d.timezone)}
        </small>
      )}
      <small>
        {d?.timezone} · {d ? d.capacity - d.reservedSeats : 0} cupos disponibles
      </small>
      <label>
        Personas
        <input
          type="number"
          min={minGuests}
          max={limit}
          required
          disabled={busy}
          value={guests}
          onChange={(e) => setGuests(e.target.valueAsNumber || 0)}
        />
      </label>
      <small>
        {money(priceCop)} por persona · De {minGuests} a {limit} personas
      </small>
      <div className={styles.total} aria-live="polite">
        <span>Total</span>
        <strong>{money(priceCop * guests)}</strong>
      </div>
      <small>
        Reserva sin pago online. No se realizará ningún cobro en este paso.
      </small>
      {riskDocumentVersionId ? <label><input type="checkbox" required disabled={busy} /> He leído y acepto el <a href="/legal/riesgos" target="_blank" rel="noreferrer">Reconocimiento de riesgos y seguridad</a> para esta reserva.</label> : <p role="status">Las reservas estarán disponibles cuando se publique el reconocimiento de riesgos.</p>}
      {error && (
        <p className={styles.error} role="alert">
          {error}
        </p>
      )}
      <Action disabled={busy || !riskDocumentVersionId || guests < minGuests || guests > limit}>
        {busy
          ? "Confirmando…"
          : authenticated
            ? "Confirmar reserva"
            : "Iniciar sesión para reservar"}
      </Action>
    </form>
  );
}
