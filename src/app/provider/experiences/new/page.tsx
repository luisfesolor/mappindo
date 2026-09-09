import { TourBuilder } from "@/components/tour-builder";
import { providerPage } from "@/modules/auth/page-access";
export default async function NewTour() {
  const user = await providerPage("/provider/experiences/new");
  return (
    <section className="wrap">
      <p className="eyebrow">NUEVO PLAN</p>
      <h1>Crea tu plan.</h1>
      <p>Dale forma paso a paso. Guardaremos tus avances al continuar.</p>
      <TourBuilder provider={user.provider} />
    </section>
  );
}
