import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight, MapPin, Route, Users } from "lucide-react";
export default function Home() {
  return (
    <>
      <section className="hero">
        <div>
          <p className="eyebrow">COLOMBIA · A TU MANERA</p>
          <h1>
            Un lugar.
            <br />
            Mil historias.
            <br />
            <span>
              Alguien que
              <br />
              las conoce.
            </span>
          </h1>
          <p>
            Descubre un destino de la mano de quienes lo viven. Conoce a tu
            anfitrión, explora su recorrido y encuentra tu próxima experiencia.
          </p>
          <Link className="button" href="/experiences">
            Explorar experiencias <ArrowUpRight size={20} />
          </Link>
          <div className="hero-note">
            <MapPin size={18} /> El encuentro es el punto de partida.
          </div>
        </div>
        <figure className="hero-photo">
          <Image
            src="/travel/cartagena.webp"
            alt="Torre del Reloj y plaza en Cartagena de Indias"
            fill
            sizes="(max-width: 760px) 100vw, 50vw"
            priority
          />
          <figcaption>
            <span>UN LUGAR PARA EMPEZAR</span>
            <strong>Cartagena.</strong>
            <small>Bolívar, Colombia</small>
          </figcaption>
        </figure>
      </section>
      <section className="section">
        <div className="section-heading">
          <p className="eyebrow">CONOCER EMPIEZA POR CONECTAR</p>
          <h2>
            La experiencia también
            <br />
            está en quién te acompaña.
          </h2>
        </div>
        <div className="three">
          <article>
            <Users />
            <h3>Conoce a la persona</h3>
            <p>
              Un guía profesional o un anfitrión local. Su historia, sus idiomas
              y sus verificaciones, con claridad.
            </p>
          </article>
          <article>
            <Route />
            <h3>Explora el recorrido</h3>
            <p>
              Consulta las paradas, el punto de encuentro y lo que incluye antes
              de dar el siguiente paso.
            </p>
          </article>
          <article>
            <MapPin />
            <h3>Comparte lo que sabes</h3>
            <p>
              Convierte tu conocimiento local en una experiencia con un
              recorrido propio.
            </p>
            <Link href="/provider">Crear mi experiencia →</Link>
          </article>
        </div>
      </section>
      <p className="photo-credit">
        Fotografía: Bernard Gagnon ·{" "}
        <a href="https://commons.wikimedia.org/wiki/File:Puerta_del_Reloj,_Cartagena_03.jpg">
          Puerta del Reloj
        </a>{" "}
        ·{" "}
        <a href="https://creativecommons.org/licenses/by-sa/4.0">
          CC BY-SA 4.0
        </a>
        . Versión WebP de la landing de Mappindo.
      </p>
    </>
  );
}
