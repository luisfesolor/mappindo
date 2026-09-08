import { TourBuilder } from "@/components/tour-builder";
export default function NewTour() {
  return (
    <section className="wrap">
      <p className="eyebrow">COMPARTE LO QUE CONOCES</p>
      <h1>Crea tu experiencia.</h1>
      <p>
        Empieza por la historia, dibuja el recorrido y cuenta qué van a
        descubrir.
      </p>
      <TourBuilder />
    </section>
  );
}
