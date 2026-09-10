import Link from "next/link";
import {
  ArrowUpRight,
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
import { discover, type DiscoveryParams } from "@/modules/tours/discovery";
import { categoryIds, categoryLabels } from "@/modules/tours/categories";
import { tourPhoto } from "@/modules/tours/presentation";
import { Photo } from "./photo";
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
  const { tours, q, destination, category, sort, relatedOnly } =
    await discover(params);
  const featured = tours[0];
  function categoryHref(id: string) {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (destination) s.set("destination", destination);
    if (id) s.set("category", id);
    if (sort !== "relevance") s.set("sort", sort);
    return "/?" + s.toString();
  }
  return (
    <div className="discovery">
      <section className="discovery-intro">
        <p className="eyebrow">
          <MapPin size={15} />
          {destination || <RotatingCity />} <span>· CON QUIEN CONOCE</span>
        </p>
        <div className="intro-line">
          <div>
            <h1>
              Conoce la ciudad <span>con alguien que sí la vive.</span>
            </h1>
            <p>
              Encuentra planes creados por guías y anfitriones que conocen el
              lugar.
            </p>
          </div>
          <a className="intro-note" href="#planes">
            Explorar planes <ArrowUpRight size={20} />
          </a>
        </div>
      </section>
      <form className="discovery-search" action="/">
        <label className="query-field">
          <Search size={22} />
          <span className="sr-only">Qué quieres descubrir</span>
          <PlanSearchInput
            key={q}
            initialQuery={q}
            plans={tours.map((t) => ({
              name: t.name,
              categoryId: t.categoryId,
            }))}
          />
        </label>
        <label className="city-field">
          <MapPin size={20} />
          <span className="sr-only">Ciudad</span>
          <input
            name="destination"
            defaultValue={destination}
            placeholder="Ciudad"
            maxLength={100}
          />
        </label>
        <input type="hidden" name="category" value={category} />
        <button>
          Buscar planes <ArrowUpRight size={18} />
        </button>
      </form>
      <nav className="category-chips" aria-label="Categorías">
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
      </nav>
      {featured ? (
        <section className="discovery-banner">
          <Photo src={tourPhoto(featured)} alt={featured.name} priority />
          <div className="banner-copy">
            <p className="eyebrow">HECHO POR LOCALES · {featured.city}</p>
            <h2>{featured.name}</h2>
            <p>Un recorrido con {featured.provider.displayName}.</p>
            <Link
              className="button secondary"
              href={`/experiences/${featured.citySlug}/${featured.slug}`}
            >
              Conoce este plan <ArrowUpRight size={18} />
            </Link>
          </div>
        </section>
      ) : (
        <section className="discovery-banner">
          <Photo
            src="/travel/cartagena.webp"
            alt="Torre del Reloj en Cartagena de Indias"
            priority
          />
          <div className="banner-copy">
            <p className="eyebrow">HECHO POR LOCALES</p>
            <h2>
              ¿Conoces bien tu ciudad?
              <br />
              Crea un plan.
            </h2>
            <p>Define las paradas, el precio y el tamaño del grupo.</p>
            <Link className="button secondary" href="/provider/experiences/new">
              Crear mi primer plan <ArrowUpRight size={18} />
            </Link>
          </div>
          <span className="banner-location">Cartagena, Colombia</span>
        </section>
      )}
      <section
        id="planes"
        className="discovery-results"
        aria-labelledby="plans-title"
      >
        <div className="results-heading">
          <div>
            <h2 id="plans-title">Planes para conocer la ciudad</h2>
            <p>
              {tours.length === 60 ? "Mostrando hasta 60" : tours.length}{" "}
              {tours.length === 1 ? "plan" : "planes"} para descubrir · Precios
              en pesos colombianos
            </p>
          </div>
          <form className="sort-form" action="/">
            <input type="hidden" name="q" value={q} />
            <input type="hidden" name="destination" value={destination} />
            <input type="hidden" name="category" value={category} />
            <label>
              <span className="sr-only">Ordenar planes</span>
              <select name="sort" defaultValue={sort}>
                {q && <option value="relevance">Más relevantes</option>}
                <option value="recent">Más recientes</option>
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
        {tours.length ? (
          <div className="discovery-grid">
            {tours.map((t) => (
              <TourCard key={t.id} tour={t} />
            ))}
          </div>
        ) : (
          <div className="empty">
            <h3>
              {q || destination || category
                ? "No encontramos planes con estos filtros."
                : "Aún no hay planes publicados."}
            </h3>
            <p>
              {q || destination || category
                ? "Prueba otra ciudad, categoría o palabra."
                : "Cuando los anfitriones publiquen sus recorridos, los encontrarás aquí."}
            </p>
            <Link href={q || destination || category ? "/" : "/provider"}>
              {q || destination || category
                ? "Ver todos los planes"
                : "Comparte tu primer recorrido"}{" "}
              →
            </Link>
          </div>
        )}
      </section>
      <aside className="provider-invite">
        <div>
          <p className="eyebrow">¿CONOCES CADA RINCÓN?</p>
          <h2>Publica recorridos por tu ciudad.</h2>
          <p>Crea un perfil, verifica tu identidad y prepara tu primer plan.</p>
        </div>
        <Link className="button" href="/provider/experiences/new">
          Crear un plan <ArrowUpRight size={18} />
        </Link>
      </aside>
    </div>
  );
}
