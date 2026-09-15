import "server-only";
import { db } from "@/lib/db";
import { admin } from "@/modules/auth/authorization";
import type { Prisma, BookingStatus } from "@/generated/prisma/client";
import { bookingLabels } from "./domain";

export function bookingFilters(
  params: Record<string, string | string[] | undefined>,
): {
  q: string;
  status: BookingStatus | "";
  period: "upcoming" | "past" | "";
  page: number;
} {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const status =
    typeof params.status === "string" &&
    Object.hasOwn(bookingLabels, params.status)
      ? (params.status as BookingStatus)
      : "";
  const period =
    params.period === "upcoming" || params.period === "past"
      ? params.period
      : "";
  const n = typeof params.page === "string" ? Number(params.page) : 1;
  const page = Number.isFinite(n)
    ? Math.max(1, Math.min(10000, Math.floor(n)))
    : 1;
  return { q, status, period, page };
}
export type BookingFilters = ReturnType<typeof bookingFilters>;
export function adminBookingHref(
  filters: BookingFilters,
  page = filters.page,
  id?: string,
) {
  const params = new URLSearchParams({
    section: "bookings",
    q: filters.q,
    status: filters.status,
    period: filters.period,
    page: String(page),
  });
  if (id) params.set("id", id);
  return `/admin?${params}`;
}
const listSelect = {
  id: true,
  status: true,
  guests: true,
  totalCop: true,
  createdAt: true,
  user: { select: { name: true } },
  tour: { select: { name: true, provider: { select: { displayName: true } } } },
  departure: { select: { startsAt: true, timezone: true } },
} satisfies Prisma.BookingSelect;

export async function adminBookings(filters: BookingFilters) {
  await admin();
  const f = bookingFilters({ ...filters, page: String(filters.page) });
  const text = { contains: f.q, mode: "insensitive" as const };
  const where: Prisma.BookingWhereInput = {
    ...(f.status ? { status: f.status } : {}),
    ...(f.period
      ? {
          departure: {
            startsAt:
              f.period === "past" ? { lt: new Date() } : { gte: new Date() },
          },
        }
      : {}),
    ...(f.q
      ? {
          OR: [
            { id: text },
            { user: { name: text } },
            { user: { email: text } },
            { tour: { name: text } },
            { tour: { provider: { displayName: text } } },
          ],
        }
      : {}),
  };
  const exact = f.q
    ? await db().booking.findFirst({
        where: { AND: [where, { id: { equals: f.q, mode: "insensitive" } }] },
        select: listSelect,
      })
    : null;
  // Most recently created first; period filters order departures nearest first (or latest past).
  // A full ID match occupies one stable slot ahead of the remaining results.
  const rows = await db().booking.findMany({
    where: exact ? { AND: [where, { id: { not: exact.id } }] } : where,
    select: listSelect,
    orderBy: [
      ...(f.period
        ? [
            {
              departure: {
                startsAt:
                  f.period === "past" ? ("desc" as const) : ("asc" as const),
              },
            },
          ]
        : []),
      { createdAt: "desc" },
      { id: "asc" },
    ],
    take: 51 - (exact && f.page === 1 ? 1 : 0),
    skip: Math.max(0, (f.page - 1) * 50 - (exact ? 1 : 0)),
  });
  const result = exact && f.page === 1 ? [exact, ...rows] : rows;
  return { rows: result.slice(0, 50), hasNext: result.length > 50 };
}

export async function adminBooking(id: string) {
  await admin();
  if (!id || id.length > 100) return null;
  return db().booking.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      createdAt: true,
      updatedAt: true,
      completedAt: true,
      expiresAt: true,
      guests: true,
      unitPriceCop: true,
      totalCop: true,
      commissionBps: true,
      commissionCop: true,
      providerAmountCop: true,
      policySnapshot: true,
      user: { select: { id: true, name: true, email: true } },
      departure: {
        select: {
          id: true,
          startsAt: true,
          timezone: true,
          capacity: true,
          reservedSeats: true,
          blocked: true,
        },
      },
      tour: {
        select: {
          id: true,
          name: true,
          city: true,
          citySlug: true,
          slug: true,
          provider: {
            select: {
              id: true,
              displayName: true,
              type: true,
              verifications: { select: { kind: true, status: true } },
            },
          },
          stops: {
            orderBy: { position: "asc" },
            take: 1,
            select: { name: true, address: true },
          },
        },
      },
      review: { select: { rating: true, status: true, body: true } },
      payments: {
        orderBy: [{ createdAt: "desc" }, { id: "asc" }],
        take: 51,
        select: {
          id: true,
          provider: true,
          providerReference: true,
          amountCop: true,
          status: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });
}
