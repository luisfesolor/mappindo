import Image from "next/image";
import { Action } from "@/components/action";
export default function NotFound() {
  return (
    <section className="wrap not-found-page">
      <Image
        src="/illustrations/404.webp"
        alt="Dos viajeros buscan su camino junto a un letrero 404"
        width={2048}
        height={1153}
        sizes="(max-width: 760px) 90vw, 700px"
        priority
      />
      <h1>Nos salimos del camino.</h1>
      <p>Esta página no existe, pero tu próximo plan puede estar muy cerca.</p>
      <Action href="/">
        Volver al inicio
      </Action>
    </section>
  );
}
