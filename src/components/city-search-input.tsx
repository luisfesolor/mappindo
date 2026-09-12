"use client";
import { useId, useState } from "react";
import { suggestCities } from "@/modules/tours/cities";
export function CitySearchInput({
  initialQuery,
  cities,
}: {
  initialQuery: string;
  cities: string[];
}) {
  const [value, setValue] = useState(initialQuery),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(-1);
  const id = useId();
  const matches = suggestCities(cities, value).map((name) => ({ name }));
  const expanded = open && matches.length > 0;
  function choose(name: string) {
    setValue(name);
    setOpen(false);
    setActive(-1);
  }
  return (
    <div className="plan-search-input">
      <input
        name="destination"
        value={value}
        maxLength={100}
        placeholder="Ciudad"
        aria-label="Ciudad"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        aria-activedescendant={
          expanded && active >= 0 ? `${id}-${active}` : undefined
        }
        autoComplete="off"
        onChange={(e) => {
          setValue(e.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setOpen(false)}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            setActive(-1);
          }
          if (
            (e.key === "ArrowDown" || e.key === "ArrowUp") &&
            matches.length
          ) {
            e.preventDefault();
            setOpen(true);
            setActive((n) =>
              e.key === "ArrowDown"
                ? (n + 1) % matches.length
                : n < 0
                  ? matches.length - 1
                  : (n - 1 + matches.length) % matches.length,
            );
          }
          if (e.key === "Enter" && expanded && active >= 0) {
            e.preventDefault();
            choose(matches[active].name);
          }
        }}
      />
      {expanded && (
        <ul
          id={id}
          role="listbox"
          aria-label="Ciudades disponibles"
          className="search-suggestions"
        >
          {matches.map((p, i) => (
            <li
              key={p.name}
              id={`${id}-${i}`}
              role="option"
              aria-selected={active === i}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(p.name)}
            >
              {p.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
