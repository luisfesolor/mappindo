"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Search, X } from "lucide-react";
import { ProviderAvatar } from "./provider-avatar";
type Suggestion = {
  id: string;
  displayName: string;
  avatarSrc?: string;
  avatarPresetId?: string;
};
export function HostSearchInput({ initialQuery }: { initialQuery: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [results, setResults] = useState<Suggestion[]>([]);
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open || value.trim().length < 2) return;
    const abort = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/hosts/suggestions?q=${encodeURIComponent(value.trim())}`,
          { signal: abort.signal },
        );
        if (!response.ok) return;
        const data: Suggestion[] = await response.json();
        if (!abort.signal.aborted) setResults(data);
      } catch {
        /* Full server search remains available if suggestions fail. */
      }
    }, 250);
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [value, open]);
  const expanded = open && results.length > 0;
  function choose(host: Suggestion) {
    setValue(host.displayName);
    setOpen(false);
    setActive(-1);
    setResults([]);
    router.push(`/hosts/${encodeURIComponent(host.id)}`);
  }
  return (
    <div className="host-search-input" onBlur={() => setOpen(false)}>
      <Search size={18} aria-hidden="true" />
      <input
        ref={input}
        name="q"
        type="search"
        role="combobox"
        value={value}
        maxLength={80}
        aria-label="Buscar guía o anfitrión por nombre"
        placeholder="¿Con quién quieres conocer la ciudad?"
        autoComplete="off"
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? id : undefined}
        aria-activedescendant={
          expanded && active >= 0 ? `${id}-${active}` : undefined
        }
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          setValue(e.target.value);
          setResults([]);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") {
            setOpen(false);
            setActive(-1);
          }
          if (expanded && (e.key === "ArrowDown" || e.key === "ArrowUp")) {
            e.preventDefault();
            setActive((n) =>
              e.key === "ArrowDown"
                ? (n + 1) % results.length
                : n <= 0
                  ? results.length - 1
                  : n - 1,
            );
          }
          if (e.key === "Enter" && expanded && active >= 0) {
            e.preventDefault();
            choose(results[active]);
          }
        }}
      />
      {value && (
        <button
          type="button"
          className="host-search-clear"
          aria-label="Limpiar nombre de guía o anfitrión"
          onClick={() => {
            setValue("");
            setResults([]);
            setOpen(false);
            setActive(-1);
            if (initialQuery) router.push("/hosts#hosts-results");
            input.current?.focus();
          }}
        >
          <X size={18} aria-hidden="true" />
        </button>
      )}
      {expanded && (
        <ul
          id={id}
          role="listbox"
          aria-label="Guías y anfitriones encontrados"
          className="search-suggestions"
        >
          {results.map((host, i) => (
            <li
              key={host.id}
              id={`${id}-${i}`}
              role="option"
              aria-selected={i === active}
              onPointerDown={(e) => e.preventDefault()}
              onClick={() => choose(host)}
            >
              <span aria-hidden="true">
                <ProviderAvatar
                  name={host.displayName}
                  src={host.avatarSrc}
                  presetId={host.avatarPresetId}
                />
              </span>
              <Link
                href={`/hosts/${encodeURIComponent(host.id)}`}
                tabIndex={-1}
                style={{ color: "inherit", textDecoration: "none" }}
                onClick={(event) => event.stopPropagation()}
                onNavigate={() => setOpen(false)}
              >
                {host.displayName}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
