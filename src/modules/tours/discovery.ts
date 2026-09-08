import "server-only";
import { avatarSelect } from "@/modules/auth/avatars";
import { db } from "@/lib/db";
import { categoryIds } from "./categories";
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
  const sort = params.sort === "price" ? "price" : "recent";
  const tours = await db().tour.findMany({
    where: {
      status: "PUBLISHED",
      provider: { user: { suspendedAt: null } },
      ...(destination
        ? { city: { contains: destination, mode: "insensitive" as const } }
        : {}),
      ...(category ? { categoryId: category } : {}),
      ...(q
        ? {
            OR: [
              { name: { contains: q, mode: "insensitive" as const } },
              { description: { contains: q, mode: "insensitive" as const } },
              { area: { contains: q, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    include: {
      provider: { include: { user: { select: avatarSelect } } },
      images: { orderBy: { position: "asc" }, take: 1 },
    },
    orderBy:
      sort === "price"
        ? [{ priceCop: "asc" }, { id: "asc" }]
        : [{ publishedAt: "desc" }, { id: "asc" }],
    take: 60,
  });
  return { tours, q, destination, category, sort };
}
export type DiscoveryTour = Awaited<
  ReturnType<typeof discover>
>["tours"][number];
