import Image from "next/image";
import Link from "next/link";
import { db } from "@/lib/db";
import { publicImage } from "@/modules/storage/s3";
export const dynamic = "force-dynamic";
export const metadata = { title: "Explora experiencias" };
export default async function Experiences({
  searchParams,
}: {
  searchParams: Promise<{ destination?: string }>;
}) {
  const { destination } = await searchParams;
  const tours = process.env.DATABASE_URL
    ? await db().tour.findMany({
        where: {
          status: "PUBLISHED",
          provider: { user: { suspendedAt: null } },
          ...(destination
            ? {
                city: {
                  contains: destination.slice(0, 100),
                  mode: "insensitive" as const,
                },
              }
            : {}),
        },
        include: {
          images: { orderBy: { position: "asc" }, take: 1 },
          provider: true,
        },
        take: 60,
        orderBy: { publishedAt: "desc" },
      })
    : null;
  return (
    <section className="wrap">
      <p className="eyebrow">CONOCE CON QUIEN CONOCE</p>
      <h1>Encuentra tu próxima historia.</h1>
      <form className="toolbar">
        <label>
          ¿Dónde quieres empezar?
          <input
            name="destination"
            placeholder="Ciudad o destino"
            defaultValue={destination}
            maxLength={100}
          />
        </label>
        <button>Buscar experiencias</button>
      </form>
      {tours === null ? (
        <p className="empty">El catálogo todavía no está disponible.</p>
      ) : tours.length === 0 ? (
        <div className="empty">
          <h2>
            Aún no hay experiencias publicadas
            {destination ? " en este destino" : ""}.
          </h2>
          <p>¿Conoces un lugar que merece compartirse?</p>
          <Link href="/provider">Crea la primera experiencia →</Link>
        </div>
      ) : (
        <div className="cards">
          {tours.map((t) => (
            <article className="card" key={t.id}>
              {t.images[0] && publicImage(t.images[0].objectKey) && (
                <Image
                  unoptimized
                  width={1200}
                  height={800}
                  src={publicImage(t.images[0].objectKey)}
                  alt={t.images[0].alt}
                  loading="lazy"
                />
              )}
              <div className="card-body">
                <small>
                  {t.city} · {t.durationMinutes} min
                </small>
                <h2>
                  <Link href={`/experiences/${t.citySlug}/${t.slug}`}>
                    {t.name}
                  </Link>
                </h2>
                <p>Con {t.provider.displayName}</p>
                <strong>{t.priceCop.toLocaleString("es-CO")} COP</strong>
                <small> / persona</small>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
