"use client";

import * as Popover from "@radix-ui/react-popover";
import { CalendarDays, ChevronDown, ChevronLeft, ChevronRight } from "lucide-react";
import { useId, useState, type ReactNode } from "react";
import { todayInZone, validDateKey } from "@/lib/calendar";

const weekdays = ["L", "M", "M", "J", "V", "S", "D"];
const monthLabel = new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", month: "long", year: "numeric" });

export function MappindoCalendar({ value, onSelect, disabledDate }: { value: string; onSelect: (date: string) => void; disabledDate: (date: string) => boolean }) {
  const [month, setMonth] = useState(() => validDateKey(value) ? value.slice(0, 7) : todayInZone("America/Bogota").slice(0, 7));
  const first = new Date(`${month}-01T00:00:00.000Z`);
  const count = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + 1, 0)).getUTCDate();
  const offset = (first.getUTCDay() + 6) % 7;
  function moveMonth(by: number) {
    setMonth(new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth() + by, 1)).toISOString().slice(0, 7));
  }
  return (
    <div className="mappindo-calendar">
      <div className="mappindo-calendar-heading">
        <button type="button" aria-label="Mes anterior" onClick={() => moveMonth(-1)}><ChevronLeft size={18} /></button>
        <strong>{monthLabel.format(first)}</strong>
        <button type="button" aria-label="Mes siguiente" onClick={() => moveMonth(1)}><ChevronRight size={18} /></button>
      </div>
      <div className="mappindo-calendar-grid">
        {weekdays.map((day, index) => <span key={index} aria-hidden="true">{day}</span>)}
        {Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}
        {Array.from({ length: count }, (_, index) => {
          const date = `${month}-${String(index + 1).padStart(2, "0")}`;
          return <button key={date} type="button" aria-label={new Intl.DateTimeFormat("es-CO", { timeZone: "UTC", dateStyle: "full" }).format(new Date(`${date}T00:00:00Z`))} aria-pressed={value === date} disabled={disabledDate(date)} onClick={() => onSelect(date)}>{index + 1}</button>;
        })}
      </div>
    </div>
  );
}

export function CalendarPopover({ label, triggerText, value, onSelect, disabledDate, disabled, open, onOpenChange, children }: {
  label: string; triggerText: string; value: string; onSelect: (date: string) => void;
  disabledDate: (date: string) => boolean; disabled?: boolean;
  open: boolean; onOpenChange: (open: boolean) => void; children?: ReactNode;
}) {
  const id = useId();
  return <div className="calendar-field">
    <span id={id}>{label}</span>
    <Popover.Root open={open} onOpenChange={onOpenChange}>
      <Popover.Trigger className="calendar-trigger" aria-labelledby={id} disabled={disabled} type="button">
        <CalendarDays size={18} aria-hidden="true" /><span>{triggerText}</span><ChevronDown size={18} aria-hidden="true" />
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content className="calendar-popover" sideOffset={6} align="start" collisionPadding={12} aria-label={`Seleccionar ${label.toLowerCase()}`}>
          <MappindoCalendar value={value} onSelect={onSelect} disabledDate={disabledDate} />
          {children}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  </div>;
}
