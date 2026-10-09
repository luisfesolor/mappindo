import { notFound, permanentRedirect } from "next/navigation";
import { Discovery } from "@/components/discovery";
import { publicMetadata } from "@/lib/site-metadata";
import { metadataExcerpt } from "@/lib/structured-data";
import { publicCityCatalog } from "@/modules/tours/city-catalog";
import type { HomeParams } from "@/modules/tours/home-url";
import { cityPath } from "@/modules/tours/home-url";

type Props = {
  params: Promise<{ city: string }>;
  searchParams: Promise<HomeParams>;
};

export async function generateMetadata({ params, searchParams }: Props) {
  const [{ city: slug }, query] = await Promise.all([params, searchParams]);
  const city = await publicCityCatalog(slug);
  if (!city) notFound();
  const metadata = publicMetadata(
    `Experiencias y planes en ${city.name}`,
    metadataExcerpt(city.summary),
    cityPath(city.slug, query),
  );
  return {
    ...metadata,
    ...(query.q || query.category || query.sort
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

export default async function CityExperiences({ params, searchParams }: Props) {
  const [{ city: slug }, query] = await Promise.all([params, searchParams]);
  const city = await publicCityCatalog(slug);
  if (!city) notFound();
  if ("destination" in query || "pageSize" in query)
    permanentRedirect(cityPath(city.slug, query));
  return <Discovery params={query} city={city} />;
}
