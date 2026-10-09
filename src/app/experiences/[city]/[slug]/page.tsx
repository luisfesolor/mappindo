import { publicPlanReviews } from "@/modules/reviews/queries";
import { pageNumber } from "@/lib/pagination";
import { ReviewSummary } from "@/components/review-summary";
import { PublicReviews } from "@/components/public-reviews";
import { BookingSelector } from "@/components/booking-selector";
import { publishedLegal } from "@/modules/legal/service";
import { availableDepartures } from "@/modules/bookings/queries";
import { HostType, IdentityStatus } from "@/components/host-status";
import { PublicRoute } from "@/components/public-route";
import { AccentEnding } from "@/components/accent-dot";
import { publicProviderType } from "@/modules/providers/public-type";
import {
  ArrowLeft,
  ArrowRight,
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
import { ReportPlan } from "@/components/report-plan";
import { savedPlans } from "@/modules/tours/saved";
import { Languages } from "@/components/languages";
import Image from "next/image";
import { notFound } from "next/navigation";
import Link from "next/link";
import { publicTour } from "@/modules/tours/queries";
import { publicImage } from "@/modules/storage/s3";
import { Photo } from "@/components/photo";
import { ProviderAvatar } from "@/components/provider-avatar";
import { tourPhoto, providerPhoto } from "@/modules/tours/presentation";
import { publicMetadata } from "@/lib/site-metadata";
import { StructuredData } from "@/components/structured-data";
import { metadataExcerpt, touristTripData } from "@/lib/structured-data";
import { categoryLabel } from "@/modules/tours/categories";
import { publicCatalogCities } from "@/modules/tours/city-catalog";
type Props = {
  params: Promise<{ city: string; slug: string }>;
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};
export const dynamic = "force-dynamic";
export async function generateMetadata({ params }: Props) {
  const { city, slug } = await params;
  const t = await publicTour(city, slug);
  if (!t) notFound();
  const path = `/experiences/${encodeURIComponent(t.citySlug)}/${encodeURIComponent(t.slug)}`;
  return publicMetadata(`${t.name} · ${t.city}`, metadataExcerpt(`${t.city} · ${approximateDuration(t.durationMinutes)}. ${t.description}`), path, tourPhoto(t) || undefined);
}
export default async function Detail({ params, searchParams }: Props) {
  const { city, slug } = await params;
  const query = await searchParams;
  const requestedReviewPage = pageNumber(query.reviewPage);
  const t = await publicTour(city, slug);
  if (!t) notFound();
  const [saved, departures, reviews, risk, cities] = await Promise.all([
    savedPlans(),
    availableDepartures(t.id, t.minGuests),
    publicPlanReviews(t.id, requestedReviewPage),
    publishedLegal("RISK_ACKNOWLEDGEMENT"),
    publicCatalogCities(),
  ]);
  const hasCityPage = cities.some(city => city.slug === t.citySlug);
  const reviewHref = (page: number) => {
    const params = new URLSearchParams();
    for (const [key, value] of Object.entries(query)) {
      if (key === "reviewPage") continue;
      for (const item of Array.isArray(value) ? value : value === undefined ? [] : [value])
        params.append(key, item);
    }
    if (page > 1) params.set("reviewPage", String(page));
    const suffix = params.toString();
    return `/experiences/${encodeURIComponent(city)}/${encodeURIComponent(slug)}${suffix ? `?${suffix}` : ""}#traveler-reviews`;
  };
  return (
    <section className="wrap plan-detail">
      <StructuredData data={touristTripData(t, tourPhoto(t) || undefined, hasCityPage)} />
      <Link className="plan-back" href="/experiences">
        <ArrowLeft size={17} />
        Explorar planes
      </Link>
      <p className="eyebrow">
        {categoryLabel(t.categoryId)} · {t.area && `${t.area} · `}
        {hasCityPage ? <Link href={`/experiences/${encodeURIComponent(t.citySlug)}`}>{t.city}</Link> : t.city}
        {" · "}{approximateDuration(t.durationMinutes)}
      </p>
      <h1><AccentEnding text={t.name} /></h1>
      <ReviewSummary {...reviews.reputation} />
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
            <PublicRoute stops={t.stops} />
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
          <PublicReviews rows={reviews.rows} pagination={reviews.pagination} href={reviewHref} />
        </div>
        <aside className="plan-summary" aria-label="Precio y datos del plan">
          <p className="summary-price">${t.priceCop.toLocaleString("es-CO")}</p>
          <p className="summary-currency">COP por persona</p>
          <BookingSelector
            departures={departures.map((d) => ({
              ...d,
              startsAt: d.startsAt.toISOString(),
            }))}
            minGuests={t.minGuests}
            maxGuests={t.maxGuests}
            priceCop={t.priceCop}
            authenticated={saved.authenticated}
            planPath={`/experiences/${city}/${slug}`}
            riskDocumentVersionId={risk?.id ?? null}
          />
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
            inline
            id={t.id}
            name={t.name}
            initialSaved={saved.ids.has(t.id)}
            authenticated={saved.authenticated}
          />
          <p className="summary-note">
            Guarda este plan para volver a consultarlo.
          </p>
          <Link className="summary-host" href={`/hosts/${t.provider.id}`}>
            Conoce a tu anfitrión <ArrowRight size={18} aria-hidden="true" />
          </Link>
          <ReportPlan
            id={t.id}
            planPath={`/experiences/${city}/${slug}`}
            authenticated={saved.authenticated}
          />
        </aside>
      </div>
    </section>
  );
}
