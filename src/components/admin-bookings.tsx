import { Action } from "@/components/action";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  adminBooking,
  adminBookings,
  adminBookingHref,
  bookingFilters,
} from "@/modules/bookings/admin-query";
import { bookingLabels, departureDate, money } from "@/modules/bookings/domain";
import { publicProviderType } from "@/modules/providers/public-type";
import adminStyles from "@/app/admin/admin.module.css";
import styles from "./admin-bookings.module.css";

type Detail = NonNullable<Awaited<ReturnType<typeof adminBooking>>>;
const date = (d: Date) =>
  d.toLocaleString("es-CO", {
    timeZone: "America/Bogota",
    dateStyle: "medium",
    timeStyle: "short",
  });
function Status({ status }: { status: keyof typeof bookingLabels }) {
  return <span className={adminStyles.badge}>{bookingLabels[status]}</span>;
}
function Fact({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
export function AdminBookingDetail({ booking: b }: { booking: Detail }) {
  const meeting = b.tour.stops[0];
  return (
    <div className={styles.details}>
      <section className="panel stack">
        <h2>Identificación</h2>
        <Status status={b.status} />
        <dl className={styles.facts}>
          <Fact label="Referencia">{b.id}</Fact>
          <Fact label="Creada">{date(b.createdAt)}</Fact>
          <Fact label="Actualizada">{date(b.updatedAt)}</Fact>
          {b.completedAt && (
            <Fact label="Realizada">{date(b.completedAt)}</Fact>
          )}
          {b.expiresAt && <Fact label="Vencimiento">{date(b.expiresAt)}</Fact>}
        </dl>
      </section>
      <section className="panel stack">
        <h2>Viajero y plan</h2>
        <dl className={styles.facts}>
          <Fact label="Viajero">
            <Link href={`/admin?section=users&id=${b.user.id}`}>
              {b.user.name}
            </Link>
            <br />
            {b.user.email}
          </Fact>
          <Fact label="Plan">
            <Link href={`/admin?section=plans&id=${b.tour.id}`}>
              {b.tour.name}
            </Link>{" "}
            · {b.tour.city}
            <br />
            <Link href={`/experiences/${b.tour.citySlug}/${b.tour.slug}`}>
              Ver publicación
            </Link>
          </Fact>
          <Fact label="Guía / anfitrión">
            <Link href={`/admin?section=providers&id=${b.tour.provider.id}`}>
              {b.tour.provider.displayName}
            </Link>
            <br />
            {publicProviderType(b.tour.provider) === "PROFESSIONAL_GUIDE"
              ? "Guía profesional"
              : "Anfitrión local"}
            <br />
            <Link href={`/hosts/${b.tour.provider.id}`}>
              Ver perfil público
            </Link>
          </Fact>
        </dl>
      </section>
      <section className="panel stack">
        <h2>Salida y capacidad</h2>
        <dl className={styles.facts}>
          <Fact label="Fecha y hora">
            {departureDate(b.departure.startsAt, b.departure.timezone)}
          </Fact>
          <Fact label="Zona horaria">{b.departure.timezone}</Fact>
          <Fact label="Referencia de salida">{b.departure.id}</Fact>
          <Fact label="Capacidad">{b.departure.capacity}</Fact>
          <Fact label="Cupos reservados">{b.departure.reservedSeats}</Fact>
          <Fact label="Cupos disponibles">
            {Math.max(0, b.departure.capacity - b.departure.reservedSeats)}
          </Fact>
          <Fact label="Bloqueada">{b.departure.blocked ? "Sí" : "No"}</Fact>
        </dl>
      </section>
      <section className="panel stack">
        <h2>Reserva</h2>
        <dl className={styles.facts}>
          <Fact label="Personas">{b.guests}</Fact>
          <Fact label="Precio por persona">{money(b.unitPriceCop)}</Fact>
          <Fact label="Total">{money(b.totalCop)}</Fact>
          <Fact label="Comisión (puntos básicos)">
            {b.commissionBps} ({b.commissionBps / 100} %)
          </Fact>
          <Fact label="Comisión">{money(b.commissionCop)}</Fact>
          <Fact label="Importe del creador">{money(b.providerAmountCop)}</Fact>
          <Fact label="Política guardada">
            <span className={styles.copy}>{b.policySnapshot}</span>
          </Fact>
        </dl>
      </section>
      <section className="panel stack">
        <h2>Punto de encuentro</h2>
        {meeting ? (
          <p>
            {meeting.name}
            <br />
            {meeting.address || "Sin dirección registrada"}
          </p>
        ) : (
          <p>Sin punto de encuentro registrado.</p>
        )}
      </section>
      <section className="panel stack">
        <h2>Reseña</h2>
        {b.review ? (
          <>
            <p>
              {b.review.rating} de 5 estrellas ·{" "}
              {b.review.status === "VISIBLE" ? "Publicada" : "Oculta"}
            </p>
            <p className={styles.copy}>{b.review.body}</p>
            <Link href={`/admin?section=reviews&filter=${b.review.status}`}>
              Ir a moderación de reseñas
            </Link>
          </>
        ) : (
          <p>Sin reseña registrada.</p>
        )}
      </section>
      <section className="panel stack">
        <h2>Pago</h2>
        {!b.payments.length ? (
          <p>Sin cobro online registrado</p>
        ) : (
          <>
            {b.payments.slice(0, 50).map((p) => (
              <dl className={styles.facts} key={p.id}>
                <Fact label="Referencia de pago">{p.id}</Fact>
                <Fact label="Proveedor">{p.provider}</Fact>
                <Fact label="Referencia del proveedor">
                  {p.providerReference || "Sin referencia"}
                </Fact>
                <Fact label="Estado registrado">{p.status}</Fact>
                <Fact label="Importe">{money(p.amountCop)}</Fact>
                <Fact label="Creado">{date(p.createdAt)}</Fact>
                <Fact label="Actualizado">{date(p.updatedAt)}</Fact>
              </dl>
            ))}
            {b.payments.length > 50 && (
              <p>Se muestran los 50 registros más recientes de esta reserva.</p>
            )}
          </>
        )}
      </section>
    </div>
  );
}

export async function AdminBookings({
  params,
}: {
  params: Record<string, string | string[] | undefined>;
}) {
  const filters = bookingFilters(params);
  if (typeof params.id === "string" && params.id) {
    const booking = await adminBooking(params.id);
    if (!booking) notFound();
    return (
      <>
        <Link href={adminBookingHref(filters)}>← Volver a reservas</Link>
        <p>Consulta de solo lectura</p>
        <AdminBookingDetail booking={booking} />
      </>
    );
  }
  const { rows, hasNext } = await adminBookings(filters);
  return (
    <>
      <div className="panel">
        <form
          action="/admin"
          method="get"
          className={styles.filters}
          role="search"
          aria-label="Buscar reservas"
        >
          <input type="hidden" name="section" value="bookings" />
          <label className={styles.search}>
            Buscar reserva
            <input
              name="q"
              defaultValue={filters.q}
              maxLength={100}
              placeholder="Referencia, viajero, email, plan o creador"
            />
          </label>
          <label>
            Estado
            <select name="status" defaultValue={filters.status}>
              <option value="">Todas</option>
              <option value="CONFIRMED">Confirmadas</option>
              <option value="COMPLETED">Realizadas</option>
              <option value="CANCELLED">Canceladas</option>
              <option value="EXPIRED">Expiradas</option>
              <option value="PENDING_PAYMENT">Pendientes de pago</option>
            </select>
          </label>
          <label>
            Periodo
            <select name="period" defaultValue={filters.period}>
              <option value="">Todas</option>
              <option value="upcoming">Próximas</option>
              <option value="past">Pasadas</option>
            </select>
          </label>
          <Action variant="primary" type="submit">
            Buscar
          </Action>
          <Link href="/admin?section=bookings">Limpiar</Link>
        </form>
      </div>
      <p>
        Solo lectura ·{" "}
        {filters.period === "upcoming"
          ? "Salidas más próximas primero"
          : filters.period === "past"
            ? "Salidas pasadas más recientes primero"
            : "Reservas más recientes primero"}
      </p>
      <section className="panel">
        {!rows.length ? (
          <p>No encontramos reservas con esos criterios.</p>
        ) : (
          <table className={styles.table}>
            <caption className={styles.caption}>
              Reservas · página {filters.page}
            </caption>
            <thead>
              <tr>
                <th>Referencia / estado</th>
                <th>Plan / creador</th>
                <th>Viajero</th>
                <th>Salida</th>
                <th>Personas / total</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((b) => (
                <tr key={b.id}>
                  <td data-label="Referencia / estado">
                    <Link href={adminBookingHref(filters, filters.page, b.id)}>
                      {b.id}
                    </Link>
                    <br />
                    <Status status={b.status} />
                  </td>
                  <td data-label="Plan / creador">
                    <strong>{b.tour.name}</strong>
                    <br />
                    {b.tour.provider.displayName}
                  </td>
                  <td data-label="Viajero">{b.user.name}</td>
                  <td data-label="Salida">
                    {departureDate(b.departure.startsAt, b.departure.timezone)}
                  </td>
                  <td data-label="Personas / total">
                    {b.guests} {b.guests === 1 ? "persona" : "personas"}
                    <br />
                    {money(b.totalCop)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
        <nav className={adminStyles.nav} aria-label="Páginas de reservas">
          {filters.page > 1 && (
            <Link href={adminBookingHref(filters, filters.page - 1)}>
              Anterior
            </Link>
          )}
          <span>Página {filters.page}</span>
          {hasNext && (
            <Link href={adminBookingHref(filters, filters.page + 1)}>
              Siguiente
            </Link>
          )}
        </nav>
      </section>
    </>
  );
}
