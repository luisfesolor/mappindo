"use client";
import { Action } from "./action";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { departureDate } from "@/modules/bookings/domain";
import { bogotaInstant, departureDateLocked, todayInZone, wallTime } from "@/lib/calendar";
import { CalendarPopover } from "./mappindo-calendar";
import styles from "./booking.module.css";
type Departure = {
  id: string;
  startsAt: string;
  timezone: string;
  capacity: number;
  reservedSeats: number;
  blocked: boolean;
  _count: { bookings: number };
};
export function DepartureManager({
  tourId,
  departures,
  minGuests,
  maxGuests,
  published,
}: {
  tourId: string;
  departures: Departure[];
  minGuests: number;
  maxGuests: number;
  published: boolean;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [editing, setEditing] = useState<Departure | null>(null);
  const [startsAt, setStartsAt] = useState("");
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [capacity, setCapacity] = useState(maxGuests);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState("");
  async function mutate(method: string, id: string, body?: unknown) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const r = await fetch(
        `/api/tours/${tourId}/departures${id ? `/${id}` : ""}`,
        {
          method,
          headers: { "Content-Type": "application/json" },
          ...(body ? { body: JSON.stringify(body) } : {}),
        },
      );
      const data = await r.json();
      if (!r.ok) throw Error(data.error || "No pudimos guardar la salida.");
      formRef.current?.reset();
      setMessage(
        method === "DELETE"
          ? "Salida eliminada."
          : "Disponibilidad actualizada.",
      );
      setEditing(null);
      setStartsAt("");
      setDeleting("");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Inténtalo de nuevo.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      {error && (
        <p role="alert" className={styles.error}>
          {error}
        </p>
      )}
      {message && (
        <p role="status" className={styles.success}>
          {message}
        </p>
      )}
      <div className={styles.split}>
        <form
          ref={formRef}
          className={`${styles.card} ${styles.form}`}
          onSubmit={(e) => {
            e.preventDefault();
            const form = new FormData(e.currentTarget);
            // Date editing is offered only for Colombia; preserve other timezones exactly.
            const instantValue = bogotaInstant(startsAt);
            const lockedDate = departureDateLocked(editing);
            if (!lockedDate && !instantValue) {
              setError("Elige una fecha y hora válidas.");
              return;
            }
            const instant = lockedDate ? editing!.startsAt : instantValue;
            void mutate(editing ? "PATCH" : "POST", editing?.id ?? "", {
              startsAt: instant,
              capacity: Number(form.get("capacity")),
            });
          }}
        >
          <h2>{editing ? "Editar salida" : "Nueva salida"}</h2>
          {!published && !editing && <p>Publica el plan para añadir fechas.</p>}
          <CalendarPopover
            label="Fecha y hora"
            triggerText={startsAt ? startsAt.replace("T", " · ") || "Selecciona fecha y hora" : "Selecciona fecha y hora"}
            value={startsAt.slice(0, 10)}
            onSelect={(date) => setStartsAt(`${date}T${startsAt.split("T")[1] ?? ""}`)}
            disabledDate={(date) => date < todayInZone("America/Bogota")}
            disabled={busy || departureDateLocked(editing)}
            open={calendarOpen}
            onOpenChange={setCalendarOpen}
          >
            <label className="calendar-time">Hora (HH:MM)
              <input type="text" inputMode="numeric" placeholder="09:30" maxLength={5} value={startsAt.split("T")[1] ?? ""} onChange={(event) => setStartsAt(`${startsAt.slice(0, 10)}T${event.target.value}`)} />
            </label>
            <button type="button" className="secondary" disabled={!bogotaInstant(startsAt)} onClick={() => setCalendarOpen(false)}>Listo</button>
          </CalendarPopover>
          <small>
            {editing?.timezone ?? "America/Bogota"} · La fecha no se puede
            cambiar si hay reservas.
          </small>
          <label>
            Cupos totales
            <input
              name="capacity"
              type="number"
              required
              min={Math.max(minGuests, editing?.reservedSeats ?? 0)}
              max={maxGuests}
              value={capacity}
              disabled={busy}
              onChange={(e) => setCapacity(e.target.valueAsNumber)}
            />
          </label>
          <Action disabled={busy || (!published && !editing)}>
            {busy ? "Guardando…" : editing ? "Guardar salida" : "Crear salida"}
          </Action>
          {editing && (
            <button
              type="button"
              className="secondary"
              disabled={busy}
              onClick={() => {
                setEditing(null);
                setStartsAt("");
              }}
            >
              Cancelar edición
            </button>
          )}
        </form>
        <div className={styles.rows}>
          {!departures.length && (
            <div className={styles.card}>
              <h2>Sin próximas salidas</h2>
              <p>
                Añade una fecha para que los viajeros puedan reservar este plan.
              </p>
            </div>
          )}
          {departures.map((d) => (
            <article className={styles.card} key={d.id}>
              <h3>{departureDate(d.startsAt, d.timezone)}</h3>
              <span className="badge">
                {d.blocked
                  ? "Bloqueada"
                  : d.reservedSeats >= d.capacity
                    ? "Completa"
                    : "Disponible"}
              </span>
              <p>
                {d.capacity} totales · {d.reservedSeats} reservados ·{" "}
                {d.capacity - d.reservedSeats} disponibles
              </p>
              <div className={styles.actions}>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => {
                    setEditing(d);
                    const wall = wallTime(d.startsAt, d.timezone);
                    setStartsAt(`${wall.date}T${wall.time}`);
                    setCapacity(d.capacity);
                  }}
                >
                  Editar salida
                </button>
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() =>
                    void mutate("PATCH", d.id, { blocked: !d.blocked })
                  }
                >
                  {d.blocked ? "Desbloquear" : "Bloquear"}
                </button>
                {!d._count.bookings && !d.reservedSeats && (
                  <button
                    type="button"
                    className="secondary"
                    disabled={busy}
                    onClick={() => setDeleting(d.id)}
                  >
                    Eliminar salida
                  </button>
                )}
              </div>
              {deleting === d.id && (
                <div role="group" aria-label="Confirmar eliminación">
                  <p>
                    ¿Eliminar esta salida sin reservas? No se puede deshacer.
                  </p>
                  <div className={styles.actions}>
                    <button
                      type="button"
                      className="secondary"
                      disabled={busy}
                      onClick={() => setDeleting("")}
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      className="button destructive-quiet"
                      disabled={busy}
                      onClick={() => void mutate("DELETE", d.id)}
                    >
                      Eliminar definitivamente
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
        </div>
      </div>
    </>
  );
}
