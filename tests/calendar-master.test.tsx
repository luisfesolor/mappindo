import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MappindoCalendar } from "@/components/mappindo-calendar";
import { DeparturePicker } from "@/components/departure-picker";
import { bogotaInstant, departureDateLocked, departureDays, todayInZone, validDateKey, wallTime } from "@/lib/calendar";

describe("Mappindo calendar and departure selection", () => {
  it("validates exact Bogotá minutes and rejects invalid calendar dates or time", () => {
    expect(bogotaInstant("2026-09-25T09:37")).toBe("2026-09-25T14:37:00.000Z");
    expect(wallTime("2026-09-26T04:30:00.000Z", "America/Bogota")).toEqual({ date: "2026-09-25", time: "23:30" });
    expect(todayInZone("America/Bogota", new Date("2026-09-26T03:00:00.000Z"))).toBe("2026-09-25");
    for (const bad of ["2026-02-30", "2026-13-01", "2026-9-25"]) expect(validDateKey(bad)).toBe(false);
    for (const bad of ["2026-02-30T09:37", "2026-09-25T24:00", "2026-09-25T09:60", "2026-09-25T09:37:30"])
      expect(bogotaInstant(bad)).toBeNull();
  });

  it("renders selected and disabled days in the shared calendar", () => {
    const html = renderToStaticMarkup(<MappindoCalendar value="2026-09-25" onSelect={() => {}} disabledDate={(day) => day !== "2026-09-25"} />);
    expect(html).toMatch(/aria-pressed="true"[^>]*>25<\/button>/);
    expect(html).toMatch(/aria-pressed="false" disabled=""[^>]*>24<\/button>/);
    expect(html).toContain("Mes anterior");
    expect(html).toContain("Mes siguiente");
    const empty = renderToStaticMarkup(<MappindoCalendar value="" onSelect={() => {}} disabledDate={() => false} />);
    expect(empty).not.toContain('aria-pressed="true"');
  });

  it("groups multiple times by each departure's own timezone and preserves departure IDs", () => {
    const departures = [
      { id: "morning", startsAt: "2026-09-25T14:37:00.000Z", timezone: "America/Bogota", capacity: 8, reservedSeats: 2 },
      { id: "evening", startsAt: "2026-09-26T04:30:00.000Z", timezone: "America/Bogota", capacity: 6, reservedSeats: 1 },
      { id: "other-zone", startsAt: "2026-09-26T04:30:00.000Z", timezone: "UTC", capacity: 5, reservedSeats: 0 },
    ];
    const days = departureDays(departures);
    expect(days.get("2026-09-25")?.map((row) => row.id)).toEqual(["morning", "evening"]);
    expect(days.get("2026-09-26")?.map((row) => row.id)).toEqual(["other-zone"]);
    const html = renderToStaticMarkup(<DeparturePicker departures={departures} selected="evening" onChange={() => {}} />);
    expect(html).toContain("Fecha y hora");
    expect(html).toContain("25");
    expect(html).not.toContain("<select");
  });

  it("keeps dates locked once bookings exist or when an existing departure uses another timezone", () => {
    expect(departureDateLocked(null)).toBe(false);
    expect(departureDateLocked({ timezone: "America/Bogota", _count: { bookings: 0 } })).toBe(false);
    expect(departureDateLocked({ timezone: "America/Bogota", _count: { bookings: 1 } })).toBe(true);
    expect(departureDateLocked({ timezone: "UTC", _count: { bookings: 0 } })).toBe(true);
  });
});
