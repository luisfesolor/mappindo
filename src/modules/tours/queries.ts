import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
export const publicTour = cache(async (city: string, slug: string) =>
  db().tour.findFirst({
    where: {
      citySlug: city,
      slug,
      status: "PUBLISHED",
      provider: { user: { suspendedAt: null } },
    },
    include: {
      provider: { include: { verifications: true } },
      images: { orderBy: { position: "asc" } },
      stops: { orderBy: { position: "asc" } },
    },
  }),
);
