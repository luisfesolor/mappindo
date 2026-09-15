import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
vi.mock("@/lib/db", () => ({ db: vi.fn() }));
vi.mock("@/modules/auth/authorization", () => ({ admin: vi.fn() }));
import {
  bookingFilters,
  adminBookingHref,
} from "@/modules/bookings/admin-query";
import { AdminBookingDetail } from "@/components/admin-bookings";
it("normalizes and bounds operational query parameters", () => {
  expect(
    bookingFilters({
      q: "  Ana  ",
      status: "CONFIRMED",
      period: "upcoming",
      page: "2.9",
    }),
  ).toEqual({ q: "Ana", status: "CONFIRMED", period: "upcoming", page: 2 });
  expect(
    bookingFilters({
      q: ["x"],
      status: "bad",
      period: "bad",
      page: "Infinity",
    }),
  ).toEqual({ q: "", status: "", period: "", page: 1 });
  expect(bookingFilters({ q: "x".repeat(200), page: "999999" })).toMatchObject({
    q: "x".repeat(100),
    page: 10000,
  });
});
it("preserves all filters when paginating and entering detail", () => {
  const f = bookingFilters({
    q: "Ana & Juan",
    status: "CANCELLED",
    period: "past",
  });
  const url = new URL(adminBookingHref(f, 2, "booking-1"), "http://localhost");
  expect(Object.fromEntries(url.searchParams)).toEqual({
    section: "bookings",
    q: "Ana & Juan",
    status: "CANCELLED",
    period: "past",
    page: "2",
    id: "booking-1",
  });
});
it("detail is read-only and never interprets confirmation as payment", () => {
  const now = new Date("2026-01-02T18:00:00Z");
  const booking: Parameters<typeof AdminBookingDetail>[0]["booking"] = {
    id: "booking-1",
    status: "CONFIRMED",
    createdAt: now,
    updatedAt: now,
    completedAt: null,
    expiresAt: null,
    guests: 2,
    unitPriceCop: 10000,
    totalCop: 20000,
    commissionBps: 1000,
    commissionCop: 2000,
    providerAmountCop: 18000,
    policySnapshot: "Política original",
    user: { id: "user-1", name: "Viajero", email: "traveler@example.test" },
    departure: {
      id: "departure-1",
      startsAt: now,
      timezone: "America/Bogota",
      capacity: 6,
      reservedSeats: 2,
      blocked: false,
    },
    tour: {
      id: "tour-1",
      name: "Plan",
      city: "Bogotá",
      citySlug: "bogota",
      slug: "plan",
      provider: {
        id: "host-1",
        displayName: "Creador",
        type: "PROFESSIONAL_GUIDE",
        verifications: [],
      },
      stops: [],
    },
    review: null,
    payments: [],
  };
  const html = renderToStaticMarkup(<AdminBookingDetail booking={booking} />);
  expect(html).toContain("Sin cobro online registrado");
  expect(html).toContain("Anfitrión local");
  expect(html).toContain("Política original");
  expect(html).toContain("$20.000 COP");
  expect(html).toContain("Sin punto de encuentro registrado.");
  expect(html).not.toMatch(/<button|<form|<input|<select/);
  const paid = renderToStaticMarkup(
    <AdminBookingDetail
      booking={{
        ...booking,
        payments: [
          {
            id: "payment-1",
            provider: "TEST",
            providerReference: null,
            status: "PENDING",
            amountCop: 20000,
            createdAt: now,
            updatedAt: now,
          },
        ],
      }}
    />,
  );
  expect(paid).toContain("PENDING");
  expect(paid).not.toContain("Sin cobro online registrado");
});
