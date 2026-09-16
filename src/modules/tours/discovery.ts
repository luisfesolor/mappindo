import "server-only";
import { avatarSelect } from "@/modules/auth/avatars";
import { db } from "@/lib/db";
import { categoryIds } from "./categories";
import { normalizeSearch, rankPlans, type SearchPlan } from "./search";
export type DiscoveryParams = {
  q?: string;
  destination?: string;
  category?: string;
  sort?: string;
};
export async function discover(params: DiscoveryParams) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const destination =
    typeof params.destination === "string"
      ? params.destination.trim().slice(0, 100)
      : "";
  const category = categoryIds.find((id) => id === params.category) ?? "";
  const sort =
    params.sort === "rated" ? "rated" : params.sort === "price"
      ? "price"
      : params.sort === "recent"
        ? "recent"
        : q
          ? "relevance"
          : "recent";
  const where = {
    status: "PUBLISHED" as const,
    provider: { user: { suspendedAt: null } },
    ...(category ? { categoryId: category } : {}),
  };
  const browseOnly = sort !== "rated" && !normalizeSearch(q) && !normalizeSearch(destination);
  // One compact aggregate, never load review bodies or query per plan.
  const reputations = sort === "rated" ? await db().$queryRaw<
    { id: string; average: number; count: number; globalAverage: number }[]
  >`SELECT b."tourId" AS id, AVG(r.rating)::float8 AS average, COUNT(*)::int AS count,
      (SELECT AVG(rating)::float8 FROM "Review" WHERE status = 'VISIBLE') AS "globalAverage"
    FROM "Review" r JOIN "Booking" b ON b.id = r."bookingId"
    WHERE r.status = 'VISIBLE' GROUP BY b."tourId"` : [];
  const reputationById = new Map(reputations.map(r => [r.id, r]));
  // Scan searchable columns in bounded batches. Rank before limiting to 60.
  let best: ReturnType<typeof rankPlans<SearchPlan>> = [];
  let cursor: string | undefined;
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
      orderBy: browseOnly
        ? sort === "price"
          ? [{ priceCop: "asc" }, { id: "asc" }]
          : [{ publishedAt: "desc" }, { id: "asc" }]
        : { id: "asc" },
      take: browseOnly ? 60 : 300,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
    });
    best = rankPlans(
      [
        ...best.map((m) => m.plan),
        ...batch.map(t => ({ ...t, reputation: reputationById.get(t.id) })).filter((t) =>
          normalizeSearch(t.city).includes(normalizeSearch(destination)),
        ),
      ],
      q,
      sort,
    ).slice(0, 60);
    cursor = !browseOnly && batch.length === 300 ? batch.at(-1)!.id : undefined;
  } while (cursor);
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
 const rows=await db().tour.findMany({where:{status:"PUBLISHED",provider:{user:{suspendedAt:null}}},select:{city:true},distinct:["city"],orderBy:{city:"asc"}});
 return rows.map(row=>row.city).filter(city=>city.trim());
}
