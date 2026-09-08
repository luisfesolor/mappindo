import Link from "next/link";
import { notFound } from "next/navigation";
import { providerPage } from "@/modules/auth/page-access";
import { db } from "@/lib/db";
import { TourBuilder } from "@/components/tour-builder";
import { StatusButton } from "@/components/status-button";
import { tourPhoto } from "@/modules/tours/presentation";
import { tourInput } from "@/modules/tours/schema";
export default async function Edit({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const user = await providerPage();
  const { id } = await params;
  const tour = await db().tour.findFirst({
    where: { id, providerId: user.provider?.id ?? "" },
    include: { stops: { orderBy: { position: "asc" } }, images: true },
  });
  if (!tour) notFound();
  const initial = tourInput.parse({
    ...Object.fromEntries(
      [
        "name",
        "city",
        "area",
        "categoryId",
        "description",
        "durationMinutes",
        "priceCop",
        "minGuests",
        "maxGuests",
        "languages",
        "includes",
        "excludes",
        "recommendations",
        "cancellationPolicy",
      ].map((k) => [k, tour[k as keyof typeof tour]]),
    ),
    stops: tour.stops.map(
      ({ name, description, durationMinutes, latitude, longitude }) => ({
        name,
        description,
        durationMinutes,
        latitude,
        longitude,
      }),
    ),
  });
  return (
    <section className="wrap">
      <Link href="/provider">← Mis planes</Link>
      <h1>{tour.name}</h1>
      <p>
        Estado:{" "}
        {
          {
            DRAFT: "Plan en borrador",
            PUBLISHED: "Plan publicado",
            PAUSED: "Plan pausado",
          }[tour.status]
        }
      </p>
      <div className="toolbar">
        <StatusButton
          id={id}
          status={tour.status === "PUBLISHED" ? "PAUSED" : "PUBLISHED"}
        />
        {tour.status === "PUBLISHED" && (
          <Link href={`/experiences/${tour.citySlug}/${tour.slug}`}>
            Ver página pública →
          </Link>
        )}
      </div>

      <h2>Edita tu plan</h2>
      <TourBuilder initial={initial} id={id} coverUrl={tourPhoto(tour)} />
    </section>
  );
}
