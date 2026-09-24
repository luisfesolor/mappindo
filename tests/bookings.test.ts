import { describe, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
}));
import {
  bookingInput,
  departureInput,
  validateReservation,
} from "@/modules/bookings/domain";
import { BookingSelector } from "@/components/booking-selector";
import { RouteMap } from "@/components/route-map";
import { SavePlan } from "@/components/save-plan";
import { safeReturnTo } from "@/modules/auth/return-to";
const departure = () => ({
  startsAt: new Date(Date.now() + 86400000),
  blocked: false,
  capacity: 6,
  reservedSeats: 0,
  tour: {
    status: "PUBLISHED",
    moderationBlockedAt: null,
    minGuests: 2,
    maxGuests: 6,
    provider: {
      userId: "owner",
      type: "PROFESSIONAL_GUIDE",
      verifications: [
        { kind: "IDENTITY", status: "APPROVED" },
        { kind: "PROFESSIONAL", status: "APPROVED" },
      ],
      user: { suspendedAt: null, roles: [{ role: "PROVIDER" }] },
    },
  },
});
describe("bookable plan validation", () => {
  it("accepts a published future departure", () =>
    expect(() =>
      validateReservation(departure(), "traveler", 2),
    ).not.toThrow());
  it.each([0, 1, 7, 1.5, NaN])("rejects invalid guest count %s", (guests) =>
    expect(() =>
      validateReservation(departure(), "traveler", guests),
    ).toThrow(),
  );
  it.each(["DRAFT", "PAUSED"])("rejects %s plan", (status) => {
    const d = departure();
    d.tour.status = status;
    expect(() => validateReservation(d, "traveler", 2)).toThrow();
  });
  it.each(["IDENTITY", "PROFESSIONAL"] as const)(
    "rejects a published plan after %s approval is withdrawn",
    (kind) => {
      const d = departure();
      d.tour.provider.verifications.find((v) => v.kind === kind)!.status =
        "REJECTED";
      expect(() => validateReservation(d, "traveler", 2)).toThrow();
    },
  );
  it("does not require professional approval from an eligible local host", () => {
    const d = departure();
    d.tour.provider.type = "LOCAL_HOST";
    d.tour.provider.verifications[1].status = "REJECTED";
    expect(() => validateReservation(d, "traveler", 2)).not.toThrow();
  });
  it("rejects a published plan after its provider role is withdrawn", () => {
    const d = departure();
    d.tour.provider.user.roles = [];
    expect(() => validateReservation(d, "traveler", 2)).toThrow();
  });
  it("rejects past departures", () =>
    expect(() =>
      validateReservation(
        { ...departure(), startsAt: new Date(0) },
        "traveler",
        2,
      ),
    ).toThrow());
  it("rejects blocked departures", () =>
    expect(() =>
      validateReservation({ ...departure(), blocked: true }, "traveler", 2),
    ).toThrow());
  it("rejects insufficient seats", () =>
    expect(() =>
      validateReservation({ ...departure(), reservedSeats: 5 }, "traveler", 2),
    ).toThrow());
  it("rejects the owner", () =>
    expect(() => validateReservation(departure(), "owner", 2)).toThrow());
  it("rejects client supplied prices and identifiers", () =>
    expect(
      bookingInput.safeParse({
        departureId: "d",
        guests: 2,
        totalCop: 1,
        tourId: "fake",
      }).success,
    ).toBe(false));
  it("requires timezone-aware valid dates", () =>
    expect(
      departureInput.safeParse({ startsAt: "2030-01-01T12:00", capacity: 6 })
        .success,
    ).toBe(false));
  it.each([0, 51, -1, 1.5])("rejects invalid capacity %s", (capacity) =>
    expect(
      departureInput.safeParse({
        startsAt: "2030-01-01T12:00:00-05:00",
        capacity,
      }).success,
    ).toBe(false),
  );
  it("renders dates, quantity, total and confirmation", () => {
    const html = renderToStaticMarkup(
      createElement(BookingSelector, {
        departures: [
          {
            id: "d",
            startsAt: "2030-01-01T15:00:00Z",
            timezone: "America/Bogota",
            capacity: 6,
            reservedSeats: 1,
          },
        ],
        minGuests: 2,
        maxGuests: 6,
        priceCop: 60000,
        authenticated: true,
        planPath: "/experiences/bogota/plan",
        riskDocumentVersionId: "risk-test",
      }),
    );
    for (const text of [
      "Fecha y hora",
      "Personas",
      "120.000",
      "5 cupos",
      "Confirmar reserva",
      "No se realizará ningún cobro",
    ])
      expect(html).toContain(text);
  });
  it("renders empty availability", () =>
    expect(
      renderToStaticMarkup(
        createElement(BookingSelector, {
          departures: [],
          minGuests: 1,
          maxGuests: 6,
          priceCop: 60000,
          authenticated: false,
          planPath: "/experiences/bogota/plan",
          riskDocumentVersionId: null,
        }),
      ),
    ).toContain("Aún no hay fechas"));
  it("renders saving as an inline secondary alternative to booking", () => {
    const html = renderToStaticMarkup(
      createElement(SavePlan, {
        id: "plan",
        name: "Mi plan",
        initialSaved: false,
        authenticated: true,
        inline: true,
      }),
    );
    expect(html).toContain("Guardar este plan");
    expect(html).toContain('class="secondary"');
    expect(html).not.toContain('class="save-placeholder"');
  });
  it("renders a map fallback without coordinates", () =>
    expect(
      renderToStaticMarkup(createElement(RouteMap, { stops: [] })),
    ).toContain("punto de encuentro"));
  it.each([
    "/experiences/bogota/mi-plan#reservar",
    "/bookings/reservation-1",
    "/provider/bookings",
    "/provider/experiences/plan-1/departures",
  ])("preserves safe booking destinations %s", (path) =>
    expect(safeReturnTo(path)).toBe(path),
  );
  it.each([
    "/experiences/../evil",
    "/experiences/bogota/a?returnTo=https://evil.test",
    "/bookings/%2f%2fevil.test",
    "//evil.test",
    "/bookings/a\\evil",
    "/experiences/bogota/..",
    "/bookings/a\n",
  ])("rejects redirect variant %s", (path) =>
    expect(safeReturnTo(path)).toBe("/"),
  );
});
