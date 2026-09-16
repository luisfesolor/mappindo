import "server-only";
import { db } from "@/lib/db";
import { sendMail } from "@/lib/mail";
import { logger } from "@/lib/logger";
import { departureDate, money } from "./domain";
export async function notifyBooking(
  id: string,
  event: "CONFIRMED" | "CANCELLED" = "CONFIRMED",
) {
  try {
    const b = await db().booking.findUniqueOrThrow({
      where: { id },
      include: {
        user: { select: { name: true, email: true } },
        departure: true,
        tour: {
          include: {
            provider: { include: { user: { select: { email: true } } } },
            stops: { orderBy: { position: "asc" }, take: 1 },
          },
        },
      },
    });
    const meeting = b.tour.stops[0];
    const cancelled = event === "CANCELLED";
    const details = `${b.tour.name} · ${b.tour.city}\n${departureDate(b.departure.startsAt, b.departure.timezone)} (${b.departure.timezone})\n${b.guests} personas · ${money(b.totalCop)}\nCon ${b.tour.provider.displayName}\nPunto de encuentro: ${meeting ? `${meeting.name}. ${meeting.address}` : "Consulta el recorrido del plan"}\nViajero: ${b.user.name}\nReferencia: ${b.id}`;
    const results = await Promise.allSettled([
      sendMail(
        b.user.email,
        cancelled
          ? "Reserva cancelada · Mappindo"
          : "Reserva confirmada · Mappindo",
        `${details}\n${cancelled ? "Reserva cancelada. Tus cupos se han liberado." : "Reserva confirmada."} No se ha realizado ningún cobro online.\n\n${process.env.APP_ORIGIN}/bookings/${b.id}`,
        { label: "Ver mi reserva", url: `${process.env.APP_ORIGIN}/bookings/${b.id}` },
      ),
      sendMail(
        b.tour.provider.user.email,
        cancelled
          ? "Cancelación de reserva · Mappindo"
          : "Nueva reserva · Mappindo",
        `${details}\n${cancelled ? "Reserva cancelada. Los cupos vuelven a estar disponibles." : "Reserva confirmada."} No se ha realizado ningún cobro online.\n\n${process.env.APP_ORIGIN}/provider/bookings`,
        { label: "Ver reservas de mis planes", url: `${process.env.APP_ORIGIN}/provider/bookings` },
      ),
    ]);
    if (results.some((r) => r.status === "rejected"))
      logger.error({ bookingId: id }, "Booking notification email failed");
  } catch {
    logger.error({ bookingId: id }, "Booking notification email failed");
  }
}
