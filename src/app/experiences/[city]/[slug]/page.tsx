import Image from "next/image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { publicTour } from "@/modules/tours/queries";
import { publicImage } from "@/modules/storage/s3";
import { RouteMap } from "@/components/route-map";
type Props = { params: Promise<{ city: string; slug: string }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) {
  const { city, slug } = await params;
  const t = await publicTour(city, slug);
  if (!t) return { title: "Experiencia no encontrada" };
  const url = `${process.env.APP_ORIGIN}/experiences/${city}/${slug}`;
  return {
    title: t.name,
    description: t.description.slice(0, 160),
    alternates: { canonical: url },
    openGraph: {
      title: t.name,
      description: t.description.slice(0, 160),
      url,
      images:
        t.images[0] && publicImage(t.images[0].objectKey)
          ? [publicImage(t.images[0].objectKey)]
          : [],
    },
  };
}
export default async function Detail({ params }: Props) {
  const { city, slug } = await params;
  const t = await publicTour(city, slug);
  if (!t) notFound();
  return (
    <section className="wrap">
      <Link href="/experiences">← Explorar experiencias</Link>
      <p className="eyebrow">
        {t.city} · {t.durationMinutes} MINUTOS
      </p>
      <h1>{t.name}</h1>
      <p>
        Una experiencia con{" "}
        <Link href={`/hosts/${t.provider.id}`}>{t.provider.displayName}</Link>
      </p>
      <div className="gallery">
        {t.images.map(
          (i) =>
            publicImage(i.objectKey) && (
              <Image
                unoptimized
                width={1200}
                height={800}
                key={i.id}
                src={publicImage(i.objectKey)}
                alt={i.alt}
              />
            ),
        )}
      </div>
      <div className="detail-grid">
        <div className="stack">
          <section>
            <h2>Lo que vamos a descubrir</h2>
            <p style={{ whiteSpace: "pre-line" }}>{t.description}</p>
          </section>
          <section>
            <h2>Tu recorrido</h2>
            <RouteMap stops={t.stops} />
            <ol>
              {t.stops.map((s, i) => (
                <li key={s.id}>
                  <h3>
                    {s.name}
                    {i === 0 ? " · Punto de encuentro" : ""}
                  </h3>
                  <p>{s.description}</p>
                  <small>
                    {s.durationMinutes} min · {s.latitude}, {s.longitude}
                  </small>
                </li>
              ))}
            </ol>
          </section>
          {[
            ["Qué incluye", t.includes],
            ["Qué no incluye", t.excludes],
            ["Recomendaciones", t.recommendations],
            ["Cancelaciones", t.cancellationPolicy],
          ].map(([title, text]) => (
            <section key={title}>
              <h2>{title}</h2>
              <p style={{ whiteSpace: "pre-line" }}>{text}</p>
            </section>
          ))}
        </div>
        <aside className="panel stack">
          <h2>{t.priceCop.toLocaleString("es-CO")} COP</h2>
          <p>
            Por persona · {t.minGuests} a {t.maxGuests} personas
          </p>
          <p>Idiomas: {t.languages.join(", ").toUpperCase()}</p>
          <hr />
          <p>Las reservas en línea todavía no están habilitadas.</p>
          <Link href={`/hosts/${t.provider.id}`}>Conoce a tu anfitrión →</Link>
        </aside>
      </div>
    </section>
  );
}
