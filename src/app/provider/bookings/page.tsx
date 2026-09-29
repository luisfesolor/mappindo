import { providerPage } from "@/modules/auth/page-access";
import { BookingList } from "@/components/booking-list";
export const metadata = {
  title: "Reservas recibidas",
  robots: { index: false, follow: false },
};
export default async function Bookings({
  searchParams,
}: {
  searchParams: Promise<{ past?: string; page?: string; status?: string }>;
}) {
  await providerPage("/provider/bookings");
  return <BookingList received search={await searchParams} />;
}
