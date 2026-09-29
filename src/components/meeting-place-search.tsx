"use client";
import { useEffect, useId, useRef, useState } from "react";
import type { MapPlace } from "@/modules/maps/types";
import { fetchPlaces } from "@/modules/maps/client-search";
import styles from "./plan-studio.module.css";
import { CheckCircle2 } from "lucide-react";
export function MeetingPlaceSearch({
  city,
  disabled,
  onSelect,
  onManual,
  confirmed = "",
}: {
  city: string;
  disabled: boolean;
  onSelect: (place: MapPlace, query: string) => void;
  onManual?: (query: string) => void;
  confirmed?: string;
}) {
  const id = useId();
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<MapPlace[]>([]);
  const [state, setState] = useState<"idle" | "loading" | "ready" | "error">(
    "idle",
  );
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [retry, setRetry] = useState(0);
  const controller = useRef<AbortController | null>(null);
  const list = useRef<HTMLUListElement>(null);
  useEffect(() => {
    if (open && active >= 0)
      list.current?.children[active]?.scrollIntoView({ block: "nearest" });
  }, [active, open]);
  useEffect(() => {
    if (!open || disabled || query.trim().length < 3) return;
    const abort = new AbortController();
    controller.current = abort;
    const timer = setTimeout(async () => {
      try {
        const places = await fetchPlaces(query, city, abort.signal);
        if (abort.signal.aborted) return;
        setResults(places.slice(0, 5));
        setState("ready");
      } catch {
        if (!abort.signal.aborted) setState("error");
      }
    }, 350);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [query, city, open, retry, disabled]);
  function close() {
    controller.current?.abort();
    setOpen(false);
    setActive(-1);
  }
  function select(place: MapPlace) {
    close();
    setQuery("");
    setResults([]);
    setState("idle");
    onSelect(place, query);
  }
  return (
    <div
      className={styles.placeSearch}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) close();
      }}
    >
      {confirmed && (
        <div className={styles.confirmedPlace} role="status">
          <CheckCircle2 size={18} aria-hidden="true" />
          <span>
            <strong>{confirmed}</strong>
            <small>
              Ubicación fijada en el mapa. Guarda el plan para conservarla.
            </small>
          </span>
        </div>
      )}
      <label htmlFor={id}>
        {confirmed ? "Cambiar lugar" : "Buscar un lugar"} · {city}
      </label>
      <div className={styles.placeAnchor}>
        <input
          id={id}
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open && results.length > 0}
          aria-controls={`${id}-results`}
          aria-activedescendant={
            open && active >= 0 ? `${id}-${active}` : undefined
          }
          aria-describedby={`${id}-help`}
          placeholder={confirmed || "Ej. Plaza, museo o dirección"}
          maxLength={120}
          value={open ? query : confirmed || query}
          disabled={disabled}
          onChange={(e) => {
            controller.current?.abort();
            setQuery(e.target.value);
            setResults([]);
            setActive(-1);
            setOpen(true);
            setState(e.target.value.trim().length >= 3 ? "loading" : "idle");
          }}
          onFocus={() => {
            // Retain the confirmed value until the user actually starts replacing it.
            // Focusing alone must not clear the place or issue another geocoder call.
            if (!confirmed) {
              setOpen(true);
              if (!open && query.trim().length >= 3) setState("loading");
            }
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.preventDefault();
              close();
            }
            if (
              (e.key === "ArrowDown" || e.key === "ArrowUp") &&
              results.length
            ) {
              e.preventDefault();
              setOpen(true);
              setActive((i) =>
                e.key === "ArrowDown"
                  ? (i + 1) % results.length
                  : i <= 0
                    ? results.length - 1
                    : i - 1,
              );
            }
            if (e.key === "Enter") {
              e.preventDefault();
              if (open && active >= 0 && results[active])
                select(results[active]);
            }
          }}
        />
        <ul
          ref={list}
          id={`${id}-results`}
          role="listbox"
          aria-label="Lugares encontrados"
          hidden={!open || !results.length}
          className={styles.placeResults}
        >
          {results.map((place, i) => (
            <li key={`${place.id}-${i}`} role="presentation">
              <button
                type="button"
                className={styles.placeResult}
                role="option"
                id={`${id}-${i}`}
                tabIndex={-1}
                aria-selected={active === i}
                disabled={disabled}
                onPointerDown={(e) => e.preventDefault()}
                onClick={() => select(place)}
              >
                <strong>
                  {place.name} · {city}
                </strong>
                <span>
                  {place.kind && (
                    <>
                      {
                        {
                          address: "Dirección",
                          road: "Calle aproximada",
                          poi: "Negocio o lugar",
                        }[place.kind]
                      }{" "}
                      ·{" "}
                    </>
                  )}
                  {place.address}
                  {place.match === "approximate" &&
                    " · Confirma el pin en el mapa"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <small id={`${id}-help`}>
        Escribe al menos 3 caracteres. También puedes colocar el punto
        directamente en el mapa.
      </small>
      {open && (
        <>
          <div role="status" aria-live="polite">
            {state === "loading" && "Buscando lugares…"}
            {state === "ready" &&
              !results.length &&
              "No encontramos ese lugar. Ubícalo directamente en el mapa y escribe su nombre."}
            {state === "error" &&
              "La búsqueda no está disponible. Puedes usar el mapa o volver a intentarlo."}
          </div>
          {onManual && query.trim().length >= 3 && state !== "loading" && (
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => {
                close();
                onManual(query.trim());
              }}
            >
              Usar lo escrito y ubicar el pin
            </button>
          )}
          {state === "error" && (
            <button
              type="button"
              className="secondary"
              disabled={disabled}
              onClick={() => {
                setState("loading");
                setRetry((n) => n + 1);
              }}
            >
              Reintentar búsqueda
            </button>
          )}
        </>
      )}
    </div>
  );
}
