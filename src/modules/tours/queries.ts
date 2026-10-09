import "server-only";
import { avatarSelect } from "@/modules/auth/avatars";
import { cache } from "react";
import { db } from "@/lib/db";
export const publicTour = cache(async (city: string, slug: string) =>
  db().tour.findFirst({
    where: {
      citySlug: city,
      slug,
      status: "PUBLISHED",
      moderationBlockedAt: null,
      provider: { user: { suspendedAt: null } },
    },
    include: {
      provider: {
        include: { verifications: { select: { kind: true, status: true } }, user: { select: avatarSelect } },
      },
      images: { orderBy: { position: "asc" } },
      stops: { orderBy: { position: "asc" } },
    },
  }),
);
