import Image from "next/image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { publicTour } from "@/modules/tours/queries";
import { publicImage } from "@/modules/storage/s3";
import { RouteMap } from "@/components/route-map";
import { Photo } from "@/components/photo";
import { ProviderAvatar } from "@/components/provider-avatar";
import { tourPhoto, providerPhoto } from "@/modules/tours/presentation";
type Props = { params: Promise<{ city: string; slug: string }> };
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) {
  const { city, slug } = await params;
  const t = await publicTour(city, slug);
  if (!t) return { title: "Plan no encontrado" };
  const url = `${process.env.APP_ORIGIN}/experiences/${city}/${slug}`;
  return {
    title: t.name,
    description: t.description.slice(0, 160),
    alternates: { canonical: url },
    openGraph: {
      title: t.name,
      description: t.description.slice(0, 160),
      url,
      images: tourPhoto(t) ? [tourPhoto(t)] : [],
    },
  };
}
export default async function Detail({ params }: Props) {
  const { city, slug } = await params;
  const t = await publicTour(city, slug);
  if (!t) notFound();
  return (
    <section className="wrap">
      <Link href="/experiences">← Explorar planes</Link>
      <p className="eyebrow">
        {t.area || t.city} · {t.city} · {t.durationMinutes} MINUTOS
      </p>
      <h1>{t.name}</h1>
      <p>
        <ProviderAvatar
          name={t.provider.displayName}
          src={providerPhoto(t.provider)}
        />{" "}
        Un plan con{" "}
        <Link href={`/hosts/${t.provider.id}`}>{t.provider.displayName}</Link>
      </p>
      <div className="gallery">
        {t.coverPhotoUrl && (
          <Photo
            src={t.coverPhotoUrl}
            alt={t.name}
            className="detail-cover"
            priority
          />
        )}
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
      <p className="provider-kind">
        {t.provider.type === "LOCAL_HOST"
          ? "Anfitrión local"
          : "Guía profesional"}{" "}
        ·{" "}
        {t.provider.verifications.some(
          (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
        )
          ? "Identidad verificada"
          : "Identidad sin verificar"}
      </p>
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
