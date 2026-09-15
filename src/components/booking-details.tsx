import { CompleteBooking } from "./complete-booking";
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
}: {
  booking: Booking;
  traveler?: string;
  confirmation?: boolean;
}) {
  const meeting = b.tour.stops[0];
  return (
    <article className={styles.card}>
      {tourPhoto(b.tour) && (
        <Photo
          src={tourPhoto(b.tour)}
          alt={b.tour.name}
          className={styles.photo}
        />
      )}
      <h2>{b.tour.name}</h2>
      <span className="badge">{bookingLabels[b.status]}</span>
      <dl className={styles.facts}>
        <div>
          <dt>Fecha y hora · {b.departure.timezone}</dt>
          <dd>{departureDate(b.departure.startsAt, b.departure.timezone)}</dd>
        </div>
        <div>
          <dt>Ciudad</dt>
          <dd>{b.tour.city}</dd>
        </div>
        <div>
          <dt>Personas</dt>
          <dd>{b.guests}</dd>
        </div>
        <div>
          <dt>Total de la reserva</dt>
          <dd>
            {money(b.totalCop)} · {money(b.unitPriceCop)} por persona
          </dd>
        </div>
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
          <dd>
            {meeting
              ? `${meeting.name}${meeting.address ? ` · ${meeting.address}` : ""}`
              : "Consulta el recorrido del plan"}
          </dd>
        </div>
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
      <p className={styles.reference}>Referencia: {b.id}</p>
      {confirmation && (
        <>
          <p>No se ha realizado ningún cobro online.</p>
          <details>
            <summary>Política guardada con tu reserva</summary>
            <p>{b.policySnapshot}</p>
          </details>
        </>
      )}
      <div className={styles.actions}>
        <Link
          className="button secondary"
          href={`/experiences/${b.tour.citySlug}/${b.tour.slug}`}
        >
          Ver plan
        </Link>
        {!traveler && !confirmation && (
          <Link
            href={`/bookings/${b.id}${canReview(b) || b.review ? "#review" : ""}`}
          >
            {b.review
              ? "Reseña enviada"
              : canReview(b)
                ? "Dejar una reseña"
                : "Ver reserva"}
          </Link>
        )}
        {traveler && (
          <Link href={`/provider/experiences/${b.tourId}/departures`}>
            Fechas y cupos
          </Link>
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
