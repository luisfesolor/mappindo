import reviewStyles from "@/components/reviews.module.css";
import { ReviewForm } from "@/components/review-form";
import { ReviewRating } from "@/components/review-rating";
import { Action } from "@/components/action";
import { ArrowLeft } from "lucide-react";
import { canReview } from "@/modules/reviews/domain";
import { CancelBooking } from "@/components/cancel-booking";
import { notFound } from "next/navigation";
import { signedInPage } from "@/modules/auth/page-access";
import { myBooking } from "@/modules/bookings/queries";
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
  const bookingsPath =
    booking.status === "CANCELLED"
      ? "/bookings?status=cancelled"
      : booking.departure.startsAt < new Date()
        ? "/bookings?past=1"
        : "/bookings";
  return (
    <section className={`wrap ${styles.page}`}>
      <header className={`catalog-heading ${styles.header}`}>
        <Action variant="text" href={bookingsPath}>
          <ArrowLeft size={18} aria-hidden="true" />
          Mis reservas
        </Action>
        <div>
          <h1>Tu reserva</h1>
          <p>
            Estos son los detalles de tu plan. Puedes volver a consultarlos en
            Mis reservas.
          </p>
        </div>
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
        <section
          id="review"
          aria-labelledby="booking-review-heading"
          className={`tour-card ${reviewStyles.entry} ${reviewStyles.bookingReview}`}
        >
          <div className={reviewStyles.entryHeading}>
            <h2 id="booking-review-heading">Reseña enviada</h2>
            <ReviewRating rating={booking.review.rating} />
          </div>
          <p className={reviewStyles.body}>{booking.review.body}</p>
          <p className={reviewStyles.meta}>
            {booking.review.status === "HIDDEN"
              ? "Tu reseña no está publicada tras la revisión de Mappindo."
              : "Tu reseña está publicada. Gracias por compartir tu opinión."}
          </p>
        </section>
      ) : (
        canReview(booking) && (
          <section
            id="review"
            aria-labelledby="booking-review-heading"
            className={`tour-card ${reviewStyles.entry} ${reviewStyles.bookingReview}`}
          >
            <div className={reviewStyles.entryHeading}>
              <h2 id="booking-review-heading">Dejar una reseña</h2>
            </div>
            <ReviewForm bookingId={booking.id} />
          </section>
        )
      )}
    </section>
  );
}
