import { Pagination } from "@/components/pagination";
import { pageNumber } from "@/lib/pagination";
import { Action } from "@/components/action";
import { redirect } from "next/navigation";
import { AccentDot } from "@/components/accent-dot";
import { HostSearchInput } from "@/components/host-search-input";
import { publicProviderType } from "@/modules/providers/public-type";
import { publicHostCatalog } from "@/modules/providers/catalog";
import { ReviewSummary } from "@/components/review-summary";
import { planCountLabel } from "@/modules/reviews/ranking";
import styles from "./catalog.module.css";
import Link from "next/link";
import { UserRound, MapPin } from "lucide-react";
import { ProviderAvatar } from "@/components/provider-avatar";
import { providerPhoto, profileCover } from "@/modules/tours/presentation";
import { Languages } from "@/components/languages";
import { Photo } from "@/components/photo";
import { HostType, IdentityStatus } from "@/components/host-status";
import { publicMetadata } from "@/lib/site-metadata";
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string | string[]; page?: string }> }) {
  const params = await searchParams;
  const page = pageNumber(params.page);
  const metadata = publicMetadata("Guías y anfitriones locales", "Conoce a quienes comparten su ciudad. Descubre guías locales, sus planes y las reseñas de viajeros.", `/hosts${page > 1 ? `?page=${page}` : ""}`);
  return { ...metadata, ...(params.q ? { robots: { index: false, follow: true } } : {}) };
}
export default async function Hosts({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; page?: string }>;
}) {
  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim();
  const { hosts, total, page, pages } = await publicHostCatalog(
    query,
    pageNumber(params.page),
  );
  const pageHref = (n: number) =>
    "/hosts?" +
    new URLSearchParams({
      ...(query ? { q: query } : {}),
      page: String(n),
    }).toString() +
    "#hosts-results";
  if (params.page && params.page !== String(page)) redirect(pageHref(page));
  return (
    <section className="wrap hosts-catalog">
      <div className="catalog-heading" id="hosts-results">
        <div>
          <p className="eyebrow">GUÍAS LOCALES</p>
          <h1>
            Elige con quién conocer la ciudad
            <AccentDot />
          </h1>
          <p>
            Guías profesionales y anfitriones locales con planes para compartir.
          </p>
          <form
            action="/hosts#hosts-results"
            method="get"
            role="search"
            className={styles.search}
          >
            <HostSearchInput key={query} initialQuery={query} />
            <Action type="submit">Buscar</Action>
          </form>
          <p className="catalog-count">
            {total} {total === 1 ? "perfil" : "perfiles"} con planes
          </p>
        </div>
      </div>
      {hosts.length ? (
        <div className="hosts-grid">
          {hosts.map((h) => (
            <article className="host-card" key={h.id}>
              <div className="host-card-cover">
                <Photo src={profileCover(h.user)} alt="" />
                <span>
                  <MapPin size={14} />
                  {h.city}
                </span>
              </div>
              <div className="host-card-body">
                <ProviderAvatar
                  name={h.displayName}
                  src={providerPhoto(h)}
                  presetId={h.user.avatarPresetId}
                  large
                />
                <h2>
                  <Link href={`/hosts/${h.id}`}>{h.displayName}</Link>
                </h2>
                <HostType type={publicProviderType(h)} />
                <IdentityStatus
                  verified={h.verifications.some(
                    (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
                  )}
                />
                <p className="host-card-bio">
                  {h.bio ||
                    "Descubre los planes que ha preparado para conocer su ciudad."}
                </p>
                <Languages codes={h.languages} />
                <ReviewSummary
                  average={h.reputation.average}
                  count={h.reputation.count}
                />
                <div className="host-card-footer">
                  <span>
                    {planCountLabel(h.reputation.publishedPlans)}{" "}
                    {h.reputation.publishedPlans === 1
                      ? "publicado"
                      : "publicados"}
                  </span>
                  <Link href={`/hosts/${h.id}`}>
                    Ver perfil
                    <UserRound size={18} aria-hidden="true" />
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </div>
      ) : (
        <p className="empty">
          {query
            ? "No encontramos guías o anfitriones con ese nombre."
            : "Los perfiles aparecerán aquí cuando publiquen su primer plan."}
        </p>
      )}
      <Pagination page={page} pages={pages} href={pageHref} />
    </section>
  );
}
