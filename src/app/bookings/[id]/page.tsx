import reviewStyles from "@/components/reviews.module.css";
import { ReviewForm } from "@/components/review-form";
import { canReview } from "@/modules/reviews/domain";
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
      {booking.review ? (
        <section id="review" className={`${styles.card} ${reviewStyles.entry}`}>
          <h2>Reseña enviada</h2>
          <p>{booking.review.rating} de 5 estrellas</p>
          <p style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
            {booking.review.body}
          </p>
          <p>
            {booking.review.status === "HIDDEN"
              ? "Tu reseña no está publicada tras la revisión de Mappindo."
              : "Tu reseña está publicada. Gracias por compartir tu opinión."}
          </p>
        </section>
      ) : (
        canReview(booking) && (
          <section
            id="review"
            className={`${styles.card} ${reviewStyles.entry}`}
          >
            <h2>Dejar una reseña</h2>
            <ReviewForm bookingId={booking.id} />
          </section>
        )
      )}
    </section>
  );
}
