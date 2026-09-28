"use client";

import { useState } from "react";
import { departureDate } from "@/modules/bookings/domain";
import { departureDays, wallTime } from "@/lib/calendar";
import { CalendarPopover } from "./mappindo-calendar";

export type DepartureChoice = { id: string; startsAt: string; timezone: string; capacity: number; reservedSeats: number };

export function DeparturePicker({ departures, selected, onChange, disabled }: {
  departures: DepartureChoice[]; selected: string; onChange: (id: string) => void; disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const days = departureDays(departures);
  const departure = departures.find((row) => row.id === selected) ?? departures[0];
  const date = wallTime(departure.startsAt, departure.timezone).date;
  const times = days.get(date) ?? [];
  return <CalendarPopover
    label="Fecha y hora" triggerText={departureDate(departure.startsAt, departure.timezone)}
    value={date} open={open} onOpenChange={setOpen} disabled={disabled}
    disabledDate={(day) => !days.has(day)}
    onSelect={(day) => {
      const rows = days.get(day);
      if (!rows?.length) return;
      onChange(rows[0].id);
      if (rows.length === 1) setOpen(false);
    }}
  >
    {times.length > 1 && <div className="calendar-times" role="group" aria-label="Horarios disponibles">
      {times.map((row) => <button type="button" key={row.id} aria-pressed={row.id === selected} onClick={() => { onChange(row.id); setOpen(false); }}>
        {wallTime(row.startsAt, row.timezone).time} · {row.capacity - row.reservedSeats} cupos
      </button>)}
    </div>}
  </CalendarPopover>;
}
