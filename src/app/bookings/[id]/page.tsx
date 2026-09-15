import Link from "next/link";
import { CancelBooking } from "@/components/cancel-booking";
import { notFound } from "next/navigation";
import { signedInPage } from "@/modules/auth/page-access";
import { myBooking } from "@/modules/bookings/queries";
import { bookingLabels } from "@/modules/bookings/domain";
import { BookingDetails } from "@/components/booking-details";
import styles from "@/components/booking.module.css";
export const metadata = {
  title: "Tu reserva",
  robots: { index: false, follow: false },
};
export default async function Confirmation({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  await signedInPage(`/bookings/${id}`);
  const booking = await myBooking(id);
  if (!booking) notFound();
  return (
    <section className={styles.page}>
      <header className={styles.header}>
        <Link href="/bookings">← Mis reservas</Link>
        <h1>{bookingLabels[booking.status]}</h1>
        <p>
          Estos son los detalles de tu plan. Puedes volver a consultarlos en Mis
          reservas.
        </p>
      </header>
      <BookingDetails booking={booking} confirmation />
      {booking.status === "CANCELLED" && (
        <p role="status">Reserva cancelada. Tus cupos se han liberado.</p>
      )}
      {booking.status === "CONFIRMED" &&
        booking.departure.startsAt > new Date() && (
          <CancelBooking id={booking.id} name={booking.tour.name} />
        )}
    </section>
  );
}
