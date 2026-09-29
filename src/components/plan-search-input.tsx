"use client";
import { useId, useState } from "react";
import { normalizeSearch, rankPlan } from "@/modules/tours/search";
import { categoryLabels } from "@/modules/tours/categories";
type Suggestion = { name: string; categoryId: string };
const topics: Suggestion[] = [
  { name: categoryLabels.coffee, categoryId: "coffee" },
  { name: categoryLabels.nightlife, categoryId: "nightlife" },
  { name: categoryLabels.food, categoryId: "food" },
  { name: categoryLabels.culture, categoryId: "culture" },
  { name: categoryLabels.art, categoryId: "art" },
  { name: categoryLabels.nature, categoryId: "nature" },
];
export function PlanSearchInput({
  initialQuery,
  plans,
}: {
  initialQuery: string;
  plans: Suggestion[];
}) {
  const [value, setValue] = useState(initialQuery),
    [open, setOpen] = useState(false),
    [active, setActive] = useState(-1);
  const id = useId();
  const query = normalizeSearch(value);
  const unique = [
    ...new Map(
      [...plans, ...topics].map((p) => [normalizeSearch(p.name), p]),
    ).values(),
  ];
  const matches = query
    ? unique
        .map((p) => ({
          ...p,
          score: normalizeSearch(p.name).includes(query)
            ? 800
            : rankPlan(
                {
                  ...p,
                  id: p.name,
                  description: "",
                  area: "",
                  city: "",
                  priceCop: 0,
                  publishedAt: null,
                },
                value,
              ).score,
        }))
        .filter((p) => p.score >= 400)
        .sort((a, b) => b.score - a.score)
        .slice(0, 6)
    : [];
  const expanded = open && matches.length > 0;
  function choose(name: string) {
    setValue(name);
    setOpen(false);
    setActive(-1);
  }
  return (
    <div className="plan-search-input">
      <input
        name="q"
        value={value}
        maxLength={100}
        placeholder="¿Qué te gustaría descubrir?"
        aria-label="Qué quieres descubrir"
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
          aria-label="Sugerencias de planes"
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
