import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { bookingsForAccount } from "@/modules/bookings/queries";
import { BookingDetails } from "./booking-details";
import { Action } from "./action";
import styles from "./booking.module.css";
export async function BookingList({
  received = false,
  search,
}: {
  received?: boolean;
  search: { past?: string; page?: string };
}) {
  const past = search.past === "1";
  const page = Math.min(
    10000,
    Math.max(0, Number.parseInt(search.page ?? "0", 10) || 0),
  );
  const bookings = await bookingsForAccount(received, past, page);
  const path = received ? "/provider/bookings" : "/bookings";
  return (
    <section className={`wrap ${styles.page}`}>
      <header className={`catalog-heading ${styles.header}`}>
        <Action variant="text" href={received ? "/provider#tours" : "/"}>
          <ArrowLeft size={18} aria-hidden="true" />
          {received ? "Mis planes" : "Explorar planes"}
        </Action>
        <div>
          <h1>{received ? "Reservas recibidas" : "Mis reservas"}</h1>
          <p>
            {received
              ? "Los viajeros que te acompañarán en tus próximas salidas."
              : "Tus próximos planes, con todos los detalles a mano."}
          </p>
        </div>
      </header>
      <nav className={styles.tabs} aria-label="Fechas de las reservas">
        <Link href={path} aria-current={!past ? "page" : undefined}>
          Próximas
        </Link>
        <Link href={`${path}?past=1`} aria-current={past ? "page" : undefined}>
          Anteriores
        </Link>
      </nav>
      <div className={styles.rows}>
        {bookings.slice(0, 20).map((b) => (
          <BookingDetails
            key={b.id}
            booking={b}
            variant={received ? "full" : "compact"}
            traveler={
              received && "user" in b
                ? (b.user as { name: string }).name
                : undefined
            }
          />
        ))}
      </div>
      {!bookings.length && (
        <div className={`${styles.card} ${styles.empty}`}>
          <h2>
            {past
              ? "No hay reservas anteriores"
              : "Aún no hay reservas próximas"}
          </h2>
          <p>
            {received
              ? "Cuando alguien reserve uno de tus planes, lo verás aquí."
              : "Encuentra un plan y elige la fecha que más te guste."}
          </p>
          <Action variant="secondary" href={received ? "/provider#tours" : "/"}>
            {received ? "Ver mis planes" : "Explorar planes"}
          </Action>
        </div>
      )}
      <nav className={styles.actions} aria-label="Páginas de reservas">
        {page > 0 && (
          <Action
            variant="text"
            href={`${path}?past=${past ? 1 : 0}&page=${page - 1}`}
          >
            Anterior
          </Action>
        )}
        {bookings.length > 20 && (
          <Action
            variant="text"
            href={`${path}?past=${past ? 1 : 0}&page=${page + 1}`}
          >
            Siguiente
          </Action>
        )}
      </nav>
    </section>
  );
}
