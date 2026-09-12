import { TourBuilder } from "@/components/tour-builder";
import { providerPage } from "@/modules/auth/page-access";
export default async function NewTour() {
  const user = await providerPage("/provider/experiences/new");
  return <TourBuilder provider={user.provider} />;
}
