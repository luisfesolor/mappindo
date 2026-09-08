import Link from "next/link";
export const metadata = { title: "Guardados" };
export default function Saved() {
  return (
    <section className="wrap">
      <p className="eyebrow">TUS PRÓXIMAS HISTORIAS</p>
      <h1>Guardados, próximamente.</h1>
      <p>
        Estamos preparando un espacio para reunir los planes que te gustan. Por
        ahora puedes explorar los planes publicados.
      </p>
      <Link className="button" href="/">
        Explorar planes
      </Link>
    </section>
  );
}
