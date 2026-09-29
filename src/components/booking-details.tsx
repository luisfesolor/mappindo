import { CompleteBooking } from "./complete-booking";
import { CalendarDays, MapPin, Users } from "lucide-react";
import { Action } from "./action";
import { canReview } from "@/modules/reviews/domain";
import Link from "next/link";
import { Photo } from "./photo";
import { tourPhoto } from "@/modules/tours/presentation";
import { bookingLabels, departureDate, money } from "@/modules/bookings/domain";
import type { Prisma } from "@/generated/prisma/client";
import type { bookingInclude } from "@/modules/bookings/queries";
import styles from "./booking.module.css";
type Booking = Prisma.BookingGetPayload<{ include: typeof bookingInclude }>;
export function BookingDetails({
  booking: b,
  traveler,
  confirmation = false,
  variant = "full",
}: {
  booking: Booking;
  traveler?: string;
  confirmation?: boolean;
  variant?: "compact" | "full";
}) {
  const meeting = b.tour.stops[0];
  const compact = variant === "compact" && !traveler && !confirmation;
  const photo = tourPhoto(b.tour);
  const meetingLabel = meeting
    ? `${meeting.name}${meeting.address ? ` · ${meeting.address}` : ""}`
    : "Consulta el recorrido del plan";
  return (
    <article
      className={`tour-card ${styles.bookingCard} ${compact ? styles.compact : styles.full}`}
    >
      <div className={`${styles.identity} ${photo ? styles.withPhoto : ""}`}>
        {photo && (
          <Photo
            src={photo}
            alt={b.tour.name}
            className={styles.photo}
            sizes="(max-width: 720px) 100vw, 160px"
          />
        )}
        <div className={styles.planHeading}>
          <h2>{b.tour.name}</h2>
          <span className="badge">{bookingLabels[b.status]}</span>
        </div>
      </div>
      <dl className={styles.facts}>
        <div>
          <dt className={styles.dateLabel}>
            <CalendarDays size={18} aria-hidden="true" />
            Fecha y hora
          </dt>
          <dd>{departureDate(b.departure.startsAt, b.departure.timezone)}</dd>
        </div>
        {!compact && (
          <div>
            <dt>Zona horaria</dt>
            <dd>{b.departure.timezone}</dd>
          </div>
        )}
        <div>
          <dt className={styles.dateLabel}>
            <MapPin size={18} aria-hidden="true" />
            {compact ? "Lugar de encuentro" : "Ciudad"}
          </dt>
          <dd>
            {b.tour.city}
            {compact && (
              <span className={styles.secondaryValue}>{meetingLabel}</span>
            )}
          </dd>
        </div>
        <div>
          <dt className={styles.dateLabel}>
            <Users size={18} aria-hidden="true" />
            Participantes
          </dt>
          <dd>{b.guests}</dd>
        </div>
        <div>
          <dt>Total de la reserva</dt>
          <dd>
            <strong className={styles.totalValue}>{money(b.totalCop)}</strong>
            {!compact && (
              <span className={styles.secondaryValue}>
                {money(b.unitPriceCop)} por persona
              </span>
            )}
          </dd>
        </div>
        {!compact && (
          <>
            <div>
              <dt>Tu guía o anfitrión</dt>
              <dd>
                <Link href={`/hosts/${b.tour.provider.id}`}>
                  {b.tour.provider.displayName}
                </Link>
              </dd>
            </div>
            <div>
              <dt>Punto de encuentro</dt>
              <dd>{meetingLabel}</dd>
            </div>
          </>
        )}
        {traveler && (
          <>
            <div>
              <dt>Viajero</dt>
              <dd>{traveler}</dd>
            </div>
            <div>
              <dt>Cupos de la salida</dt>
              <dd>
                {b.departure.reservedSeats} reservados ·{" "}
                {b.departure.capacity - b.departure.reservedSeats} disponibles
                de {b.departure.capacity}
              </dd>
            </div>
          </>
        )}
      </dl>
      {!compact && <p className={styles.reference}>Referencia: {b.id}</p>}
      {confirmation && (
        <div className={styles.confirmation}>
          <p>No se ha realizado ningún cobro online.</p>
          <details className={styles.policy}>
            <summary>Política guardada con tu reserva</summary>
            <p>{b.policySnapshot}</p>
          </details>
        </div>
      )}
      <div className={`${styles.actions} ${styles.bookingActions}`}>
        {!traveler && !confirmation && (
          <Action variant="secondary" href={`/bookings/${b.id}`}>
            Ver reserva
          </Action>
        )}
        <Action
          variant={confirmation || traveler ? "secondary" : "text"}
          href={`/experiences/${b.tour.citySlug}/${b.tour.slug}`}
        >
          Ver plan
        </Action>
        {!traveler && !confirmation && (canReview(b) || b.review) && (
          <Action variant="text" href={`/bookings/${b.id}#review`}>
            {b.review ? "Reseña enviada" : "Dejar una reseña"}
          </Action>
        )}
        {traveler && (
          <Action
            variant="text"
            href={`/provider/experiences/${b.tourId}/departures`}
          >
            Fechas y cupos
          </Action>
        )}
        {traveler &&
          b.status === "CONFIRMED" &&
          b.departure.startsAt <= new Date() && (
            <CompleteBooking id={b.id} name={b.tour.name} />
          )}
      </div>
    </article>
  );
}
