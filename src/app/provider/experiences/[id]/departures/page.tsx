import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { notFound } from "next/navigation";
import { providerPage } from "@/modules/auth/page-access";
import { db } from "@/lib/db";
import { DepartureManager } from "@/components/departure-manager";
import styles from "@/components/booking.module.css";
export const metadata = {
  title: "Fechas y cupos",
  robots: { index: false, follow: false },
};
export default async function Departures({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await providerPage(`/provider/experiences/${id}/departures`);
  const tour = await db().tour.findFirst({
    where: { id, providerId: user.provider.id },
    include: {
      departures: {
        where: { startsAt: { gt: new Date() } },
        orderBy: { startsAt: "asc" },
        take: 100,
        include: { _count: { select: { bookings: true } } },
      },
    },
  });
  if (!tour) notFound();
  return (
    <section className={`${styles.page} departures-page`}>
      <header className={styles.header}>
        <Link className="back-link" href="/provider#tours"><ArrowLeft size={18} aria-hidden="true" /> Mis planes</Link>
        <h1>Fechas y cupos</h1>
        <p>{tour.name}</p>
        <div className={styles.actions}>
          <Link href={`/experiences/${tour.citySlug}/${tour.slug}`}>
            Ver publicación
          </Link>
          <Link href="/provider/bookings">Reservas recibidas</Link>
        </div>
      </header>
      <DepartureManager
        tourId={id}
        minGuests={tour.minGuests}
        maxGuests={tour.maxGuests}
        published={tour.status === "PUBLISHED"}
        departures={tour.departures.map((d) => ({
          ...d,
          startsAt: d.startsAt.toISOString(),
        }))}
      />
      {tour.departures.length === 100 && (
        <p>Se muestran las próximas 100 salidas.</p>
      )}
    </section>
  );
}
