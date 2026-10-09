import "server-only";
import { pageNumber, pageWindow } from "@/lib/pagination";
import { avatarSelect } from "@/modules/auth/avatars";
import { db } from "@/lib/db";
import { categoryIds } from "./categories";
import { normalizeSearch, rankPlans, type SearchPlan } from "./search";
export type DiscoveryParams = {
  q?: string;
  destination?: string;
  category?: string;
  sort?: string;
  page?: string;
};
export async function discover(params: DiscoveryParams, citySlug?: string) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const destination =
    !citySlug && typeof params.destination === "string"
      ? params.destination.trim().slice(0, 100)
      : "";
  const category = categoryIds.find((id) => id === params.category) ?? "";
  const sort =
    params.sort === "rated"
      ? "rated"
      : params.sort === "price"
        ? "price"
        : params.sort === "recent"
          ? "recent"
          : q
            ? "relevance"
            : "recent";
  const where = {
    status: "PUBLISHED" as const, moderationBlockedAt: null,
    provider: { user: { suspendedAt: null } },
    ...(citySlug ? { citySlug } : {}),
    ...(category ? { categoryId: category } : {}),
  };
  const browseOnly =
    sort !== "rated" && !normalizeSearch(q) && !normalizeSearch(destination);
  // One compact aggregate, never load review bodies or query per plan.
  const reputations =
    sort === "rated"
      ? await db().$queryRaw<
          {
            id: string;
            average: number;
            count: number;
            globalAverage: number;
          }[]
        >`SELECT b."tourId" AS id, AVG(r.rating)::float8 AS average, COUNT(*)::int AS count,
      (SELECT AVG(rating)::float8 FROM "Review" WHERE status = 'VISIBLE') AS "globalAverage"
    FROM "Review" r JOIN "Booking" b ON b.id = r."bookingId"
    WHERE r.status = 'VISIBLE' GROUP BY b."tourId"`
      : [];
  const reputationById = new Map(reputations.map((r) => [r.id, r]));
  const size = 9;
  const requested = pageNumber(params.page);
  let best: ReturnType<typeof rankPlans<SearchPlan>> = [];
  let pagination;
  if (browseOnly) {
    const total = await db().tour.count({ where });
    pagination = pageWindow(total, requested, size);
    const batch = await db().tour.findMany({
      where,
      select: {
        id: true,
        name: true,
        description: true,
        area: true,
        city: true,
        categoryId: true,
        priceCop: true,
        publishedAt: true,
      },
      orderBy:
        sort === "price"
          ? [{ priceCop: "asc" }, { id: "asc" }]
          : [{ publishedAt: "desc" }, { id: "asc" }],
      skip: pagination.skip,
      take: size,
    });
    best = rankPlans(batch, q, sort);
  } else {
    // Rank searchable columns globally; only this page loads images/relations.
    let cursor: string | undefined;
    const matches: SearchPlan[] = [];
    do {
      const batch: SearchPlan[] = await db().tour.findMany({
        where,
        select: {
          id: true,
          name: true,
          description: true,
          area: true,
          city: true,
          categoryId: true,
          priceCop: true,
          publishedAt: true,
        },
        orderBy: { id: "asc" },
        take: 300,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      });
      matches.push(
        ...batch
          .filter((t) =>
            normalizeSearch(t.city).includes(normalizeSearch(destination)),
          )
          .map((t) => ({ ...t, reputation: reputationById.get(t.id) })),
      );
      cursor = batch.length === 300 ? batch.at(-1)!.id : undefined;
    } while (cursor);
    const ranked = rankPlans(matches, q, sort);
    pagination = pageWindow(ranked.length, requested, size);
    best = ranked.slice(pagination.skip, pagination.skip + size);
  }
  const rows = await db().tour.findMany({
    where: { ...where, id: { in: best.map((m) => m.plan.id) } },
    include: {
      provider: { include: { user: { select: avatarSelect } } },
      images: { orderBy: { position: "asc" }, take: 1 },
    },
  });
  const byId = new Map(rows.map((t) => [t.id, t]));
  const tours = best.flatMap((m) => {
    const t = byId.get(m.plan.id);
    return t ? [t] : [];
  });
  return {
    tours,
    ...pagination,
    q,
    destination,
    category,
    sort,
    relatedOnly: best.length > 0 && best.every((m) => m.related),
  };
}
export type DiscoveryTour = Awaited<
  ReturnType<typeof discover>
>["tours"][number];

export async function availableCities() {
  const rows = await db().tour.findMany({
    where: { status: "PUBLISHED", moderationBlockedAt: null, provider: { user: { suspendedAt: null } } },
    select: { city: true },
    distinct: ["city"],
    orderBy: { city: "asc" },
  });
  return rows.map((row) => row.city).filter((city) => city.trim());
}

export async function discoverySources(citySlug?: string) {
  const where = {
    status: "PUBLISHED" as const, moderationBlockedAt: null,
    provider: { user: { suspendedAt: null } },
    ...(citySlug ? { citySlug } : {}),
  };
  const [featured, suggestions] = await Promise.all([
    db().tour.findMany({
      where,
      orderBy: [{ publishedAt: "desc" }, { id: "asc" }],
      take: 3,
      include: {
        provider: { include: { user: { select: avatarSelect } } },
        images: { orderBy: { position: "asc" }, take: 1 },
      },
    }),
    db().tour.findMany({
      where,
      select: { name: true, categoryId: true },
      orderBy: { id: "asc" },
    }),
  ]);
  return { featured, suggestions };
}
