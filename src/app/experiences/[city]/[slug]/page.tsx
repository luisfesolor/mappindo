import { HostType, IdentityStatus } from "@/components/host-status";
import { PlanTimeline } from "@/components/plan-timeline";
import { publicProviderType } from "@/modules/providers/public-type";
import {
  ArrowLeft,
  Compass,
  MapPin,
  Clock,
  Check,
  Minus,
  Backpack,
  Calendar,
  Users,
  Languages as LanguagesIcon,
} from "lucide-react";
import { approximateDuration } from "@/modules/tours/format";
import { SavePlan } from "@/components/save-plan";
import { savedPlans } from "@/modules/tours/saved";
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
  const saved = await savedPlans();
  return (
    <section className="wrap plan-detail">
      <Link className="plan-back" href="/experiences">
        <ArrowLeft size={17} />
        Explorar planes
      </Link>
      <p className="eyebrow">
        {t.area || t.city} · {t.city} · {approximateDuration(t.durationMinutes)}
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
      <div className="plan-trust">
        <HostType type={publicProviderType(t.provider)} />
        <IdentityStatus
          verified={t.provider.verifications.some(
            (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
          )}
        />
      </div>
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
            <PlanTimeline stops={t.stops} />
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
        <aside className="plan-summary" aria-label="Precio y datos del plan">
          <p className="summary-price">${t.priceCop.toLocaleString("es-CO")}</p>
          <p className="summary-currency">COP por persona</p>
          <dl className="summary-facts">
            <div>
              <dt>
                <Clock size={19} />
                Duración
              </dt>
              <dd>{approximateDuration(t.durationMinutes)}</dd>
            </div>
            <div>
              <dt>
                <Users size={19} />
                Grupo
              </dt>
              <dd>
                De {t.minGuests} a {t.maxGuests} personas
              </dd>
            </div>
            <div>
              <dt>
                <LanguagesIcon size={19} />
                Idiomas
              </dt>
              <dd>
                <Languages codes={t.languages} />
              </dd>
            </div>
          </dl>
          <div className="plan-trust">
            <HostType type={publicProviderType(t.provider)} />
            <IdentityStatus
              verified={t.provider.verifications.some(
                (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
              )}
            />
          </div>
          <SavePlan
            id={t.id}
            name={t.name}
            initialSaved={saved.ids.has(t.id)}
            authenticated={saved.authenticated}
            prominent
          />
          <p className="summary-note">
            Guárdalo para volver a verlo. Las reservas en línea aún no están
            disponibles.
          </p>
          <Link className="summary-host" href={`/hosts/${t.provider.id}`}>
            Conoce a tu anfitrión →
          </Link>
        </aside>
      </div>
    </section>
  );
}
