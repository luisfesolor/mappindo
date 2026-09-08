import { TourBuilder } from "@/components/tour-builder";
import { providerPage } from "@/modules/auth/page-access";
export default async function NewTour() {
  await providerPage("/provider/experiences/new");
  return (
    <section className="wrap">
      <p className="eyebrow">NUEVO PLAN</p>
      <h1>Crea tu plan.</h1>
      <p>
        Describe el recorrido, añade las paradas y define el precio y la
        capacidad. Puedes guardarlo como borrador.
      </p>
      <TourBuilder />
    </section>
  );
}
