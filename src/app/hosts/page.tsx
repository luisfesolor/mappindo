import { AccentDot } from "@/components/accent-dot";
import { publicProviderType } from "@/modules/providers/public-type";
import { publicHosts } from "@/modules/providers/catalog";
import { ReviewSummary } from "@/components/review-summary";
import { planCountLabel } from "@/modules/reviews/ranking";
import styles from "./catalog.module.css";
import Link from "next/link";
import { ArrowUpRight, MapPin } from "lucide-react";
import { ProviderAvatar } from "@/components/provider-avatar";
import { providerPhoto, profileCover } from "@/modules/tours/presentation";
import { Languages } from "@/components/languages";
import { Photo } from "@/components/photo";
import { HostType, IdentityStatus } from "@/components/host-status";
export const metadata = { title: "Guías y anfitriones locales" };
export default async function Hosts({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[] }>;
}) {
  const params = await searchParams;
  const query = (typeof params.q === "string" ? params.q : "").trim();
  const hosts = await publicHosts(query);
  return (
    <section className="wrap hosts-catalog">
      <div className="catalog-heading">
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
            action="/hosts"
            method="get"
            role="search"
            className={styles.search}
          >
            <input
              type="search"
              name="q"
              defaultValue={query}
              aria-label="Buscar guía o anfitrión por nombre"
              placeholder="Buscar por nombre"
            />
            <button type="submit" className="button secondary">
              Buscar
            </button>
            {query && <Link href="/hosts">Limpiar</Link>}
          </form>
          <p className="catalog-count">{hosts.length} perfiles con planes</p>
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
                    <ArrowUpRight size={16} />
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
    </section>
  );
}
