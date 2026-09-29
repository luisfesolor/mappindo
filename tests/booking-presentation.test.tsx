import { beforeEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("server-only", () => ({}));
const queries = vi.hoisted(() => ({
  bookingsForAccount: vi.fn(),
  myBooking: vi.fn(),
  signedInPage: vi.fn(),
}));
vi.mock("@/modules/bookings/queries", () => queries);
vi.mock("@/modules/auth/page-access", () => ({
  signedInPage: queries.signedInPage,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn() }),
  notFound: () => {
    throw new Error("NOT_FOUND");
  },
}));

import { BookingDetails } from "@/components/booking-details";
import { BookingList } from "@/components/booking-list";
import Confirmation from "@/app/bookings/[id]/page";
import { ReviewRating } from "@/components/review-rating";
import { PublicReviews } from "@/components/public-reviews";
import { pageWindow } from "@/lib/pagination";
import { departureDate } from "@/modules/bookings/domain";

type Booking = Parameters<typeof BookingDetails>[0]["booking"];
const past = new Date("2020-01-01T15:00:00Z");
const booking = (overrides: Partial<Booking> = {}): Booking => ({
  id: `booking-${"long-reference-".repeat(5)}`,
  userId: "traveler-qa",
  tourId: "plan-qa",
  departureId: "departure-qa",
  status: "COMPLETED",
  guests: 2,
  unitPriceCop: 40000,
  totalCop: 80000,
  commissionBps: 1000,
  commissionCop: 8000,
  providerAmountCop: 72000,
  policySnapshot:
    "Política original de la reserva.\nSe conserva el texto completo.",
  expiresAt: null,
  completedAt: past,
  createdAt: past,
  updatedAt: past,
  review: null,
  departure: {
    id: "departure-qa",
    tourId: "plan-qa",
    startsAt: past,
    timezone: "America/Bogota",
    capacity: 6,
    reservedSeats: 2,
    blocked: false,
    createdAt: past,
    updatedAt: past,
  },
  tour: {
    id: "plan-qa",
    providerId: "host-qa",
    categoryId: "category-qa",
    slug: "plan-qa",
    city: "Bogotá",
    citySlug: "bogota",
    area: "Centro",
    coverPhotoUrl: "/demo/plan-qa.jpg",
    name: "Paseo por el centro histórico",
    description: "Descripción del plan QA.",
    durationMinutes: 90,
    priceCop: 50000,
    minGuests: 1,
    maxGuests: 6,
    languages: ["es"],
    includes: "Recorrido",
    excludes: "Transporte",
    recommendations: "Llevar agua",
    cancellationPolicy: "Política actual del plan, distinta de la reserva.",
    status: "PUBLISHED",
    moderationBlockedAt: null,
    publishedAt: past,
    version: 1,
    createdAt: past,
    updatedAt: past,
    provider: { id: "host-qa", displayName: "Ana QA" },
    images: [],
    stops: [
      {
        id: "stop-qa",
        tourId: "plan-qa",
        position: 0,
        name: "Plaza del Rosario",
        address: "Carrera 6 con calle 12",
        description: "Encuentro",
        durationMinutes: 10,
        latitude: null,
        longitude: null,
      },
    ],
  },
  ...overrides,
});

beforeEach(() => vi.resetAllMocks());

describe("booking presentation variants", () => {
  it("keeps plan identity and operational essentials in a compact traveler row", () => {
    const b = booking();
    const html = renderToStaticMarkup(
      <BookingDetails booking={b} variant="compact" />,
    );
    for (const text of [
      b.tour.name,
      "Realizada",
      "Bogotá",
      "Plaza del Rosario",
      "Carrera 6 con calle 12",
      "Participantes",
      "$80.000 COP",
      departureDate(past),
    ])
      expect(html).toContain(text);
    expect(html).toContain('class="tour-card ');
    expect(html).toContain("lucide-calendar-days");
    expect(html).toContain(`href="/bookings/${b.id}"`);
    expect(html).toContain(`href="/bookings/${b.id}#review"`);
    expect(html).toContain('href="/experiences/bogota/plan-qa"');
    expect(html).toContain("Ver reserva");
    expect(html).toContain("Dejar una reseña");
    for (const detail of [
      "Referencia:",
      "$40.000 COP",
      "Zona horaria",
      "Tu guía o anfitrión",
      b.policySnapshot,
    ])
      expect(html).not.toContain(detail);
  });

  it("keeps the full reference, saved terms and booked prices in confirmation", () => {
    const b = booking();
    const html = renderToStaticMarkup(
      <BookingDetails booking={b} confirmation />,
    );
    for (const detail of [
      b.id,
      b.policySnapshot,
      "America/Bogota",
      "Punto de encuentro",
      "$40.000 COP",
      "$80.000 COP",
      "por persona",
      "No se ha realizado ningún cobro online.",
    ])
      expect(html).toContain(detail);
    expect(html).toMatch(/<strong[^>]*>\$80\.000 COP<\/strong>/);
    expect(html).toContain("<details");
    expect(html).toContain('href="/hosts/host-qa"');
    expect(html).not.toContain("$50.000 COP");
    expect(html).not.toContain(b.tour.cancellationPolicy);
    expect(html).not.toContain("Dejar una reseña");
  });

  it("preserves the existing meeting fallback when no stop is available", () => {
    const b = booking();
    const html = renderToStaticMarkup(
      <BookingDetails
        booking={{ ...b, tour: { ...b.tour, stops: [] } }}
        variant="compact"
      />,
    );
    expect(html).toContain("Consulta el recorrido del plan");
  });

  it.each([
    ["COMPLETED", past, null, "Dejar una reseña"],
    ["COMPLETED", null, null, null],
    ["CONFIRMED", null, null, null],
    ["CANCELLED", null, null, null],
    ["EXPIRED", null, null, null],
    ["PENDING_PAYMENT", null, null, null],
    [
      "COMPLETED",
      past,
      { rating: 4, body: "Opinión enviada anteriormente.", status: "VISIBLE" },
      "Reseña enviada",
    ],
    [
      "COMPLETED",
      past,
      { rating: 4, body: "Opinión enviada anteriormente.", status: "HIDDEN" },
      "Reseña enviada",
    ],
  ] as const)(
    "keeps the review action valid for %s / completed %s / review %s",
    (status, completedAt, review, label) => {
      const html = renderToStaticMarkup(
        <BookingDetails
          booking={booking({ status, completedAt, review })}
          variant="compact"
        />,
      );
      expect(html).toContain("Ver reserva");
      if (label) expect(html).toContain(label);
      else expect(html).not.toMatch(/Dejar una reseña|Reseña enviada|#review/);
    },
  );

  it("preserves provider data and actions even if compact is requested", () => {
    const b = booking({ status: "CONFIRMED", completedAt: null });
    const html = renderToStaticMarkup(
      <BookingDetails booking={b} traveler="Viajero QA" variant="compact" />,
    );
    for (const detail of [
      "Viajero QA",
      "Cupos de la salida",
      "2 reservados",
      "4 disponibles",
      "Fechas y cupos",
      "Plan realizado",
      b.id,
      "$40.000 COP",
      "Tu guía o anfitrión",
    ])
      expect(html).toContain(detail);
    expect(html).toContain('href="/provider/experiences/plan-qa/departures"');
    expect(html).not.toMatch(/Dejar una reseña|Reseña enviada|>Ver reserva</);
  });

  it.each(["COMPLETED", "CANCELLED", "EXPIRED"] as const)(
    "does not offer completion for a %s provider booking",
    (status) => {
      const html = renderToStaticMarkup(
        <BookingDetails booking={booking({ status })} traveler="Viajero QA" />,
      );
      expect(html).not.toContain("Plan realizado");
    },
  );

  it("does not offer completion before the departure", () => {
    const b = booking({ status: "CONFIRMED", completedAt: null });
    b.departure.startsAt = new Date(Date.now() + 86400000);
    expect(
      renderToStaticMarkup(
        <BookingDetails booking={b} traveler="Viajero QA" />,
      ),
    ).not.toContain("Plan realizado");
  });
});

describe("booking list consumers", () => {
  it("keeps past filtering and pagination with twenty compact traveler rows", async () => {
    queries.bookingsForAccount.mockResolvedValue(
      Array.from({ length: 21 }, (_, i) => booking({ id: `booking-${i}` })),
    );
    const html = renderToStaticMarkup(
      await BookingList({ search: { past: "1", page: "2" } }),
    );
    expect(queries.bookingsForAccount).toHaveBeenCalledWith(
      false,
      true,
      2,
      false,
    );
    expect(html.match(/>Ver reserva<\/a>/g)).toHaveLength(20);
    const activeTab = html.match(
      /<a\b[^>]*aria-current="page"[^>]*>Anteriores<\/a>/,
    )?.[0];
    expect(activeTab).toContain('href="/bookings?past=1"');
    expect(html).toContain('href="/bookings?past=1&amp;page=1"');
    expect(html).toContain('href="/bookings?past=1&amp;page=3"');
    expect(html).not.toContain("Referencia:");
  });

  it("keeps received reservations and their operational information", async () => {
    queries.bookingsForAccount.mockResolvedValue([
      { ...booking(), user: { name: "Viajero QA" } },
    ]);
    const html = renderToStaticMarkup(
      await BookingList({ received: true, search: {} }),
    );
    expect(queries.bookingsForAccount).toHaveBeenCalledWith(
      true,
      false,
      0,
      false,
    );
    for (const detail of [
      "Reservas recibidas",
      "Viajero QA",
      "Cupos de la salida",
      "Fechas y cupos",
      "Referencia:",
    ])
      expect(html).toContain(detail);
    expect(html).toContain('href="/provider/bookings?past=1"');
    expect(html).not.toContain("Dejar una reseña");
  });

  it.each([false, true])(
    "preserves the empty state for received=%s",
    async (received) => {
      queries.bookingsForAccount.mockResolvedValue([]);
      const html = renderToStaticMarkup(
        await BookingList({ received, search: { past: "1" } }),
      );
      expect(html).toContain("No hay reservas anteriores");
      expect(html).toContain(received ? "Ver mis planes" : "Explorar planes");
      if (!received)
        expect(html.match(/>Explorar planes<\/a>/g)).toHaveLength(1);
    },
  );

  it("keeps cancelled bookings in their own tab and preserves its pagination", async () => {
    queries.bookingsForAccount.mockResolvedValue(
      Array.from({ length: 21 }, (_, i) =>
        booking({ id: `cancelled-${i}`, status: "CANCELLED" }),
      ),
    );
    const html = renderToStaticMarkup(
      await BookingList({
        search: { status: "cancelled", past: "1", page: "1" },
      }),
    );
    expect(queries.bookingsForAccount).toHaveBeenCalledWith(
      false,
      false,
      1,
      true,
    );
    expect(html).toMatch(/<a[^>]*aria-current="page"[^>]*>Canceladas<\/a>/);
    expect(html).toContain('href="/bookings?status=cancelled&amp;page=2"');
    expect(html).toContain('href="/profile"');
  });
});

describe("booking detail and submitted review", () => {
  const page = (id = "booking-qa") =>
    Confirmation({ params: Promise.resolve({ id }) });

  it("uses a stable heading and a Lucide return action", async () => {
    queries.myBooking.mockResolvedValue(booking());
    const html = renderToStaticMarkup(await page());
    expect(queries.signedInPage).toHaveBeenCalledWith("/bookings/booking-qa");
    expect(queries.myBooking).toHaveBeenCalledWith("booking-qa");
    expect(html).toContain("<h1>Tu reserva</h1>");
    expect(html).toContain("lucide-arrow-left");
    expect(html).not.toContain("←");
    expect(html.match(/Realizada/g)).toHaveLength(1);
    expect(html.match(/type="radio"/g)).toHaveLength(5);
  });

  it("keeps a missing or unauthorized booking unavailable", async () => {
    queries.myBooking.mockResolvedValue(null);
    await expect(page("someone-elses-booking")).rejects.toThrow("NOT_FOUND");
    expect(queries.myBooking).toHaveBeenCalledWith("someone-elses-booking");
  });

  it.each(["VISIBLE", "HIDDEN"] as const)(
    "shows the submitted rating and its %s publication state without offering edits",
    async (status) => {
      const review = {
        rating: 4,
        body: "Una experiencia memorable.\nGracias por el recorrido.",
        status,
      };
      queries.myBooking.mockResolvedValue(booking({ review }));
      const html = renderToStaticMarkup(await page());
      expect(html).toContain(renderToStaticMarkup(<ReviewRating rating={4} />));
      expect(html).toContain('role="img" aria-label="4 de 5 estrellas"');
      expect(html.match(/lucide-star/g)).toHaveLength(5);
      expect(html.match(/fill="currentColor"/g)).toHaveLength(4);
      expect(html).toContain(review.body);
      expect(html).toContain(
        status === "HIDDEN"
          ? "Tu reseña no está publicada"
          : "Tu reseña está publicada",
      );
      expect(html).not.toMatch(/<textarea|Enviar reseña|Dejar una reseña/);
    },
  );

  it("keeps the same accessible star pattern in public reviews", () => {
    const html = renderToStaticMarkup(
      <PublicReviews
        rows={[
          {
            id: "review-qa",
            rating: 4,
            body: "Una experiencia memorable.",
            createdAt: past,
            booking: {
              user: {
                name: "Viajero QA",
                avatarMode: "PRESET",
                avatarPresetId: "avatar_01",
                photoKey: null,
              },
            },
          },
        ]}
        pagination={pageWindow(1, 1, 10)}
        href={(value) => `?reviewPage=${value}`}
      />,
    );
    expect(html).toContain(renderToStaticMarkup(<ReviewRating rating={4} />));
    expect(html).toContain("Reserva verificada");
    expect(html).toContain("Una experiencia memorable.");
  });

  it("shows future cancellation but no review form", async () => {
    const b = booking({ status: "CONFIRMED", completedAt: null });
    b.departure.startsAt = new Date(Date.now() + 86400000);
    queries.myBooking.mockResolvedValue(b);
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("Cancelar reserva");
    expect(html).not.toContain("<textarea");
  });

  it("keeps the cancellation status and hides cancellation and review actions", async () => {
    queries.myBooking.mockResolvedValue(
      booking({ status: "CANCELLED", completedAt: null }),
    );
    const html = renderToStaticMarkup(await page());
    expect(html).toContain("Reserva cancelada. Tus cupos se han liberado.");
    expect(html).not.toMatch(/Cancelar reserva|<textarea/);
  });
});
