import { CatalogPageSize } from "./catalog-page-size";
import { Pagination } from "./pagination";
import { redirect } from "next/navigation";
import { Action } from "./action";
import { CreatePlanCTA } from "./create-plan-cta";
import { AccentEnding } from "./accent-dot";
import { HomeSponsors } from "./home-sponsors";
import { cityOptions } from "@/modules/tours/wizard";
import { CitySearchInput } from "./city-search-input";
import { cityDisplayName, suggestCities } from "@/modules/tours/cities";
import { readHomeContent } from "@/modules/content/service";
import { selectHomeFeatured } from "@/modules/content/home";
import { FeaturedPlans } from "./featured-plans";
import { CategoryStrip } from "./category-strip";
import Link from "next/link";
import {
  Plus,
  ArrowDown,
  MapPin,
  Search,
  Compass,
  Utensils,
  Beer,
  Palette,
  Mountain,
  Coffee,
  Landmark,
} from "lucide-react";
import {
  availableCities,
  discover,
  discoverySources,
  type DiscoveryParams,
} from "@/modules/tours/discovery";
import { categoryIds, categoryLabels } from "@/modules/tours/categories";
import { tourPhoto } from "@/modules/tours/presentation";
import { TourCard } from "./tour-card";
import { RotatingCity } from "./rotating-city";
import { PlanSearchInput } from "./plan-search-input";
const icons = {
  culture: Landmark,
  food: Utensils,
  nightlife: Beer,
  art: Palette,
  nature: Mountain,
  coffee: Coffee,
};
export async function Discovery({ params }: { params: DiscoveryParams }) {
  const [catalog, home, cities, sources] = await Promise.all([
    discover(params),
    readHomeContent(),
    availableCities(),
    discoverySources(),
  ]);
  const {
    tours,
    q,
    destination,
    category,
    sort,
    relatedOnly,
    page,
    pages,
    pageSize,
    total,
  } = catalog;
  const { copy } = home;
  const featured = selectHomeFeatured(home.manual, sources.featured).map(
    (tour) => ({
      id: tour.id,
      name: tour.name,
      city: tour.city,
      host: tour.provider.displayName,
      image: tourPhoto(tour),
      href: `/experiences/${tour.citySlug}/${tour.slug}`,
    }),
  );
  function categoryHref(id: string) {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (destination) s.set("destination", destination);
    if (id) s.set("category", id);
    if (sort !== "relevance") s.set("sort", sort);
    s.set("pageSize", String(pageSize));
    return "/?" + s.toString() + "#planes";
  }
  function pageHref(next: number) {
    const url = new URL(categoryHref(category), "http://local");
    url.searchParams.set("page", String(next));
    return url.pathname + url.search + url.hash;
  }
  if (
    (params.page && params.page !== String(page)) ||
    (params.pageSize && !["6", "9"].includes(params.pageSize))
  )
    redirect(pageHref(page));
  const results = tours.length ? (
    <div className="home-tour-grid">
      {tours.map((t) => (
        <TourCard key={t.id} tour={t} />
      ))}
    </div>
  ) : null;
  return (
    <div className="discovery sponsored-feature">
      <section className="discovery-intro">
        <p className="eyebrow">
          <MapPin size={15} />
          {destination || <RotatingCity />} <span>· {copy.eyebrow}</span>
        </p>
        <div className="intro-line">
          <div>
            <h1>
              {copy.headingAccent ? (
                <>
                  {copy.heading}{" "}
                  <span>
                    <AccentEnding text={copy.headingAccent} />
                  </span>
                </>
              ) : (
                <AccentEnding text={copy.heading} />
              )}
            </h1>
            <p>{copy.subtitle}</p>
          </div>
          <a className="intro-note" href={copy.ctaHref}>
            {copy.ctaLabel} <ArrowDown size={18} aria-hidden="true" />
          </a>
        </div>
      </section>
      <form className="discovery-search" action="/#planes">
        <label className="query-field">
          <Search size={22} />
          <span className="sr-only">Qué quieres descubrir</span>
          <PlanSearchInput
            key={q}
            initialQuery={q}
            plans={sources.suggestions}
          />
        </label>
        <label className="city-field">
          <MapPin size={20} />
          <span className="sr-only">Ciudad</span>
          <CitySearchInput
            key={destination}
            initialQuery={destination}
            cities={[...cities, ...cityOptions]}
          />
        </label>
        <input type="hidden" name="category" value={category} />
        <input type="hidden" name="sort" value={sort} />
        <input type="hidden" name="pageSize" value={pageSize} />
        <Action>Buscar planes</Action>
      </form>
      <CategoryStrip>
        <Link
          className={!category ? "selected" : ""}
          href={categoryHref("")}
          aria-current={!category ? "page" : undefined}
        >
          <Compass size={21} />
          Todos los planes
        </Link>
        {categoryIds.map((id) => {
          const Icon = icons[id];
          return (
            <Link
              key={id}
              href={categoryHref(id)}
              className={category === id ? "selected" : ""}
              aria-current={category === id ? "page" : undefined}
            >
              <Icon size={21} />
              {categoryLabels[id]}
            </Link>
          );
        })}
      </CategoryStrip>
      <div className="sponsored-content">
        <HomeSponsors />
        <FeaturedPlans
          key={featured.map((plan) => plan.id).join(":") || "create-plan-promo"}
          plans={featured}
        />
        <section
          id="planes"
          className="discovery-results"
          aria-labelledby="plans-title"
        >
          <div className="results-heading">
            <div>
              <h2 id="plans-title">{copy.plansHeading}</h2>
              <p>
                {total} {total === 1 ? "plan" : "planes"} para descubrir ·{" "}
                {copy.plansSubtitle}
              </p>
            </div>
            <form className="sort-form" action="/#planes">
              <input type="hidden" name="pageSize" value={pageSize} />
              <input type="hidden" name="q" value={q} />
              <input type="hidden" name="destination" value={destination} />
              <input type="hidden" name="category" value={category} />
              <label>
                <span className="sr-only">Ordenar planes</span>
                <select name="sort" defaultValue={sort}>
                  {q && <option value="relevance">Más relevantes</option>}
                  <option value="recent">Más recientes</option>
                  <option value="rated">Mejores rankeados</option>
                  <option value="price">Menor precio</option>
                </select>
              </label>
              <button className="secondary">Ordenar</button>
            </form>
          </div>
          {relatedOnly && (
            <p className="search-related">
              También encontramos planes que pueden gustarte.
            </p>
          )}
          {!params.pageSize && !tours.length && (
            <CatalogPageSize pending={false} />
          )}
          {tours.length ? (
            params.pageSize ? (
              results
            ) : (
              <>
                <CatalogPageSize />
                <noscript>{results}</noscript>
              </>
            )
          ) : (
            <div className="empty">
              <h3>
                {q || destination || category
                  ? destination
                    ? `No encontramos planes en ${cityDisplayName([...cities, ...cityOptions], destination)} con estos filtros.`
                    : "No encontramos planes con estos filtros."
                  : "Aún no hay planes publicados."}
              </h3>
              <p>
                {q || destination || category
                  ? "Prueba otra ciudad, categoría o palabra."
                  : "Cuando los anfitriones publiquen sus recorridos, los encontrarás aquí."}
              </p>
              {destination && (
                <div className="city-alternatives">
                  {suggestCities(cities, destination).map((city) => (
                    <Link
                      key={city}
                      href={
                        "/?" +
                        new URLSearchParams({ destination: city }).toString()
                      }
                    >
                      Ver planes en {city}
                    </Link>
                  ))}
                </div>
              )}
              <Link href={q || destination || category ? "/" : "/provider"}>
                {q || destination || category
                  ? "Ver todos los planes"
                  : "Comparte tu primer recorrido"}{" "}
                {q || destination || category ? (
                  <Compass size={18} aria-hidden="true" />
                ) : (
                  <Plus size={18} aria-hidden="true" />
                )}
              </Link>
            </div>
          )}
          <Pagination page={page} pages={pages} href={pageHref} />
        </section>
        {copy.creatorVisible && (
          <aside className="provider-invite">
            <div>
              <p className="eyebrow">{copy.creatorEyebrow}</p>
              <h2>
                <AccentEnding text={copy.creatorHeading} />
              </h2>
              <p>{copy.creatorText}</p>
            </div>
            <CreatePlanCTA href={copy.creatorHref} />
          </aside>
        )}
      </div>
    </div>
  );
}
