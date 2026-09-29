import Link from "next/link";
import {
  ArrowRight,
  Bookmark,
  CalendarDays,
  MapPin,
  Users,
} from "lucide-react";
import { Action } from "./action";
import { AccentEnding } from "./accent-dot";
import { departureDate } from "@/modules/bookings/domain";
import type { travelerSummary } from "@/modules/bookings/traveler-summary";

export function TravelerActivity({
  summary,
}: {
  summary: Awaited<ReturnType<typeof travelerSummary>>;
}) {
  const { savedCount, bookingCount, nextBooking } = summary;
  return (
    <section
      className="profile-section traveler-activity"
      aria-labelledby="traveler-activity-heading"
    >
      <h2 id="traveler-activity-heading" className="profile-section-heading">
        <AccentEnding text="Descubre tu próximo plan." />
      </h2>
      <Action href="/#planes">Explorar planes</Action>
      <nav className="traveler-account-links" aria-label="Tus planes">
        <Link className="traveler-account-link" href="/saved">
          <Bookmark size={20} aria-hidden="true" />
          <span>
            <strong>Guardados</strong>
            <span>
              {savedCount
                ? `${savedCount} ${savedCount === 1 ? "plan guardado" : "planes guardados"}`
                : "Ideas para tu próxima salida"}
            </span>
          </span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
        <Link className="traveler-account-link" href="/bookings">
          <CalendarDays size={20} aria-hidden="true" />
          <span>
            <strong>Mis reservas</strong>
            <span>
              {bookingCount
                ? `${bookingCount} ${bookingCount === 1 ? "reserva en tu historial" : "reservas en tu historial"}`
                : "Fechas y detalles de tus planes"}
            </span>
          </span>
          <ArrowRight size={18} aria-hidden="true" />
        </Link>
      </nav>
      {nextBooking ? (
        <article
          className="traveler-next-booking"
          aria-labelledby="next-booking-heading"
        >
          <p className="eyebrow">TU PRÓXIMA RESERVA</p>
          <h3 id="next-booking-heading">{nextBooking.tour.name}</h3>
          <dl className="traveler-booking-facts">
            <div className="traveler-booking-date">
              <dt>
                <CalendarDays size={18} aria-hidden="true" />
                Fecha y hora
              </dt>
              <dd>
                {departureDate(
                  nextBooking.departure.startsAt,
                  nextBooking.departure.timezone,
                )}
              </dd>
            </div>
            <div>
              <dt>
                <MapPin size={18} aria-hidden="true" />
                Ciudad
              </dt>
              <dd>{nextBooking.tour.city}</dd>
            </div>
            <div>
              <dt>
                <Users size={18} aria-hidden="true" />
                Participantes
              </dt>
              <dd>{nextBooking.guests}</dd>
            </div>
          </dl>
          <Action variant="secondary" href={`/bookings/${nextBooking.id}`}>
            Ver reserva
          </Action>
        </article>
      ) : (
        <p className="traveler-no-booking">
          Cuando tengas una próxima reserva confirmada, encontrarás aquí sus
          detalles.
        </p>
      )}
    </section>
  );
}
