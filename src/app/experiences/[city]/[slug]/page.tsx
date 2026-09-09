import {
  ArrowLeft,
  Compass,
  MapPin,
  Clock,
  Check,
  Minus,
  Backpack,
  Calendar,
} from "lucide-react";
import { Languages } from "@/components/languages";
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
    <section className="wrap plan-detail">
      <Link className="plan-back" href="/experiences">
        <ArrowLeft size={17} />
        Explorar planes
      </Link>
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
            sizes="100vw"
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
        <div className="plan-story">
          <section>
            <h2>
              <Compass size={20} />
              Lo que vamos a descubrir
            </h2>
            <p style={{ whiteSpace: "pre-line" }}>{t.description}</p>
          </section>
          <section>
            <h2>
              <MapPin size={20} />
              Tu recorrido
            </h2>
            {process.env.NEXT_PUBLIC_MAP_STYLE_URL && (
              <RouteMap stops={t.stops} />
            )}
            <ol className="stop-timeline">
              {t.stops.map((s, i) => (
                <li key={s.id}>
                  <span className="stop-node" aria-hidden="true">
                    {i + 1}
                  </span>
                  <div>
                    {i === 0 && (
                      <span className="meeting-label">Punto de encuentro</span>
                    )}
                    <h3>{s.name}</h3>
                    {s.description && <p>{s.description}</p>}
                    <small>
                      <Clock size={13} />
                      {s.durationMinutes} min
                    </small>
                  </div>
                </li>
              ))}
            </ol>
          </section>
          {(
            [
              ["Qué incluye", t.includes, Check],
              ["Qué no incluye", t.excludes, Minus],
              ["Recomendaciones", t.recommendations, Backpack],
              ["Cancelaciones", t.cancellationPolicy, Calendar],
            ] as const
          )
            .filter(([, text]) => Boolean(text))
            .map(([title, text, Icon]) => (
              <section key={title}>
                <h2>
                  <Icon size={20} />
                  {title}
                </h2>
                <p style={{ whiteSpace: "pre-line" }}>{text}</p>
              </section>
            ))}
        </div>
        <aside className="panel stack plan-summary">
          <h2>{t.priceCop.toLocaleString("es-CO")} COP</h2>
          <p>
            Por persona · {t.minGuests} a {t.maxGuests} personas
          </p>
          <Languages codes={t.languages} />
          <hr />
          <p>Las reservas en línea todavía no están habilitadas.</p>
          <Link href={`/hosts/${t.provider.id}`}>Conoce a tu anfitrión →</Link>
        </aside>
      </div>
    </section>
  );
}
