import "server-only";
import { db } from "@/lib/db";
import { avatarSelect } from "@/modules/auth/avatars";
import { rankHosts, type HostReputation } from "@/modules/reviews/ranking";

export async function rankedHostReputations(query = "") {
  // Aggregate in PostgreSQL: no review bodies, private user fields or N+1.
  const rows = await db().$queryRaw<
    (HostReputation & { globalAverage: number })[]
  >`
    WITH reputation AS (
      SELECT t."providerId", AVG(r.rating)::float8 AS average, COUNT(*)::int AS count
      FROM "Review" r JOIN "Booking" b ON b.id = r."bookingId"
      JOIN "Tour" t ON t.id = b."tourId"
      WHERE r.status = 'VISIBLE' GROUP BY t."providerId"
    ), plans AS (
      SELECT "providerId", COUNT(*)::int AS count FROM "Tour"
      WHERE status = 'PUBLISHED' GROUP BY "providerId"
    )
    SELECT p.id, p."displayName", r.average, COALESCE(r.count, 0)::int AS count,
      plans.count AS "publishedPlans",
      COALESCE((SELECT AVG(rating)::float8 FROM "Review" WHERE status = 'VISIBLE'), 0) AS "globalAverage"
    FROM "ProviderProfile" p JOIN "User" u ON u.id = p."userId"
    JOIN plans ON plans."providerId" = p.id
    LEFT JOIN reputation r ON r."providerId" = p.id
    WHERE u."suspendedAt" IS NULL
      AND STRPOS(LOWER(p."displayName"), LOWER(${query.trim()})) > 0
  `;
  return rankHosts(rows, rows[0]?.globalAverage ?? 0);
}

export async function publicHosts(query = "") {
  const ranked = (await rankedHostReputations(query)).slice(0, 60);
  const profiles = await db().providerProfile.findMany({
    where: {
      id: { in: ranked.map((h) => h.id) },
      user: { suspendedAt: null },
      tours: { some: { status: "PUBLISHED" } },
    },
    include: {
      user: { select: avatarSelect },
      verifications: { select: { kind: true, status: true } },
    },
  });
  const byId = new Map(profiles.map((p) => [p.id, p]));
  return ranked.flatMap((reputation) => {
    const profile = byId.get(reputation.id);
    return profile ? [{ ...profile, reputation }] : [];
  });
}
