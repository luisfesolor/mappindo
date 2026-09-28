export function wallTime(instant: string, timezone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: timezone, year: "numeric", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).formatToParts(new Date(instant));
  const value = (type: string) => parts.find((part) => part.type === type)!.value;
  return { date: `${value("year")}-${value("month")}-${value("day")}`, time: `${value("hour")}:${value("minute")}` };
}

export function validDateKey(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

export function bogotaInstant(value: string) {
  const match = /^(\d{4}-\d{2}-\d{2})T([01]\d|2[0-3]):([0-5]\d)$/.exec(value);
  if (!match || !validDateKey(match[1])) return null;
  const instant = new Date(`${value}:00-05:00`);
  if (Number.isNaN(instant.getTime())) return null;
  const wall = wallTime(instant.toISOString(), "America/Bogota");
  return wall.date === match[1] && wall.time === `${match[2]}:${match[3]}` ? instant.toISOString() : null;
}

export function todayInZone(timezone: string, now = new Date()) {
  return wallTime(now.toISOString(), timezone).date;
}

export function departureDateLocked(departure: { timezone: string; _count: { bookings: number } } | null) {
  return Boolean(departure && (departure._count.bookings > 0 || departure.timezone !== "America/Bogota"));
}

export function departureDays<T extends { startsAt: string; timezone: string }>(departures: readonly T[]) {
  const days = new Map<string, T[]>();
  for (const departure of departures) {
    const day = wallTime(departure.startsAt, departure.timezone).date;
    days.set(day, [...(days.get(day) ?? []), departure]);
  }
  for (const rows of days.values()) rows.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  return days;
}
