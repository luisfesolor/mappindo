import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { categoryIds, categoryLabels } from "./categories";
import { approximateDuration } from "./format";

const publicPlans = {
  status: "PUBLISHED" as const,
  moderationBlockedAt: null,
  provider: { user: { suspendedAt: null } },
};

/** Enabled destinations with actual public inventory, never the QA city list. */
export const publicCatalogCities = cache(async () => {
  const cities = await db().operatingCity.findMany({
    where: { active: true },
    select: { slug: true, name: true, updatedAt: true },
    orderBy: [{ sortOrder: "asc" }, { slug: "asc" }],
  });
  if (!cities.length) return [];
  const inventory = await db().tour.groupBy({
    by: ["citySlug"],
    where: { ...publicPlans, citySlug: { in: cities.map(city => city.slug) } },
    _max: { updatedAt: true },
  });
  const updatedByCity = new Map(inventory.map(row => [row.citySlug, row._max.updatedAt]));
  return cities.flatMap(city => {
    if (!updatedByCity.has(city.slug)) return [];
    const planUpdatedAt = updatedByCity.get(city.slug);
    return [{
      ...city,
      updatedAt: planUpdatedAt && planUpdatedAt > city.updatedAt ? planUpdatedAt : city.updatedAt,
    }];
  });
});

/** React cache shares the eligibility lookup between metadata and page rendering. */
export const publicCityCatalog = cache(async (slug: string) => {
  if (slug.length > 100 || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return null;
  const city = await db().operatingCity.findFirst({
    where: { slug, active: true },
    select: { slug: true, name: true, updatedAt: true },
  });
  if (!city) return null;
  const where = { ...publicPlans, citySlug: city.slug };
  const [inventory, categories] = await Promise.all([
    db().tour.aggregate({
      where,
      _count: { _all: true },
      _min: { priceCop: true, durationMinutes: true },
      _max: { durationMinutes: true, updatedAt: true },
    }),
    db().tour.groupBy({
      by: ["categoryId"],
      where,
      _count: { _all: true },
      orderBy: { categoryId: "asc" },
    }),
  ]);
  const count = inventory._count._all;
  if (!count) return null;
  const categoryNames = categoryIds
    .filter(id => categories.some(category => category.categoryId === id))
    .map(id => categoryLabels[id]);
  const minPriceCop = inventory._min.priceCop;
  const minDuration = inventory._min.durationMinutes;
  const maxDuration = inventory._max.durationMinutes;
  const details = [
    `${count} ${count === 1 ? "plan publicado" : "planes publicados"} en ${city.name}.`,
    ...(categoryNames.length ? [`${categoryNames.join(", ")}.`] : []),
    ...(minPriceCop != null && minPriceCop > 0
      ? [`Desde $${minPriceCop.toLocaleString("es-CO")} COP por persona.`] : []),
    ...(minDuration != null && maxDuration != null
      ? [minDuration === maxDuration
        ? `Duración: ${approximateDuration(minDuration)}`
        : `Duración: de ${minDuration} a ${maxDuration} minutos aprox.`] : []),
  ];
  return {
    ...city,
    count,
    categories: categoryNames,
    minPriceCop,
    minDuration,
    maxDuration,
    summary: details.join(" "),
  };
});

export type PublicCatalogCity = NonNullable<Awaited<ReturnType<typeof publicCityCatalog>>>;
