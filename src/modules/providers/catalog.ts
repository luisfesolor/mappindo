import "server-only";
import { pageWindow } from "@/lib/pagination";
import { Prisma } from "@/generated/prisma/client";
import { userPhoto } from "@/modules/tours/presentation";
import { db } from "@/lib/db";
import { avatarSelect } from "@/modules/auth/avatars";
import { rankHosts, type HostReputation } from "@/modules/reviews/ranking";

// PostgreSQL Unicode normalization needs no extension or schema change.
// Fold both operands identically; keep display names untouched in the response.
function foldedName(value: Prisma.Sql) {
  return Prisma.sql`replace(replace(replace(
    translate(regexp_replace(lower(normalize(${value}, NFKD)), '[̀-ͯ]', '', 'g'),
      'øłđð’‘ʼ‐‑–—', ${"oldd'''----"}),
    'ß', 'ss'), 'æ', 'ae'), 'œ', 'oe')`;
}
function matchesName(query: string) {
  return Prisma.sql`STRPOS(${foldedName(Prisma.sql`p."displayName"`)}, ${foldedName(Prisma.sql`${query}`)}) > 0`;
}
export async function hostSuggestions(query: string) {
  const name = query.trim().slice(0, 80);
  if (name.length < 2) return [];
  const ranked = (await rankedHostReputations(name)).slice(0, 8);
  const profiles = await db().providerProfile.findMany({
    where: {
      id: { in: ranked.map((h) => h.id) },
      user: { suspendedAt: null },
      tours: { some: { status: "PUBLISHED", moderationBlockedAt: null } },
    },
    select: { id: true, displayName: true, user: { select: avatarSelect } },
  });
  const byId = new Map(profiles.map((p) => [p.id, p]));
  return ranked.flatMap((h) => {
    const row = byId.get(h.id);
    return row
      ? [
          {
            id: row.id,
            displayName: row.displayName,
            avatarSrc: userPhoto(row.user),
            avatarPresetId: row.user.avatarPresetId,
          },
        ]
      : [];
  });
}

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
      WHERE status = 'PUBLISHED' AND "moderationBlockedAt" IS NULL GROUP BY "providerId"
    )
    SELECT p.id, p."displayName", r.average, COALESCE(r.count, 0)::int AS count,
      plans.count AS "publishedPlans",
      COALESCE((SELECT AVG(rating)::float8 FROM "Review" WHERE status = 'VISIBLE'), 0) AS "globalAverage"
    FROM "ProviderProfile" p JOIN "User" u ON u.id = p."userId"
    JOIN plans ON plans."providerId" = p.id
    LEFT JOIN reputation r ON r."providerId" = p.id
    WHERE u."suspendedAt" IS NULL
      AND ${matchesName(query.trim().slice(0, 80))}
  `;
  return rankHosts(rows, rows[0]?.globalAverage ?? 0);
}

export async function publicHostCatalog(query = "", requested = 1) {
  const all = await rankedHostReputations(query);
  const pagination = pageWindow(all.length, requested, 12);
  const ranked = all.slice(
    pagination.skip,
    pagination.skip + pagination.pageSize,
  );
  const profiles = await db().providerProfile.findMany({
    where: {
      id: { in: ranked.map((h) => h.id) },
      user: { suspendedAt: null },
      tours: { some: { status: "PUBLISHED", moderationBlockedAt: null } },
    },
    include: {
      user: { select: avatarSelect },
      verifications: { select: { kind: true, status: true } },
    },
  });
  const byId = new Map(profiles.map((p) => [p.id, p]));
  const hosts = ranked.flatMap((reputation) => {
    const profile = byId.get(reputation.id);
    return profile ? [{ ...profile, reputation }] : [];
  });
  return { hosts, ...pagination };
}

export async function publicHosts(query = "") {
  return (await publicHostCatalog(query)).hosts;
}
