import { signedInPage } from "@/modules/auth/page-access";
import { BookingList } from "@/components/booking-list";
export const metadata = {
  title: "Mis reservas",
  robots: { index: false, follow: false },
};
export default async function Bookings({
  searchParams,
}: {
  searchParams: Promise<{ past?: string; page?: string; status?: string }>;
}) {
  await signedInPage("/bookings");
  return <BookingList search={await searchParams} />;
}
