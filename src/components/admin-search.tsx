"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Image from "next/image";
import { Search } from "lucide-react";
import styles from "@/app/admin/admin.module.css";
type Item = {
  id: string;
  name: string;
  detail: string;
  image?: string;
  href: string;
};
type Group = { label: string; items: Item[] };
export function AdminSearch({ initialQuery = "" }: { initialQuery?: string }) {
  const [query, setQuery] = useState(initialQuery);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState<{
    query: string;
    groups: Group[];
    error?: string;
  } | null>(null);
  const router = useRouter();
  const listId = useId();
  const input = useRef<HTMLInputElement>(null);
  const container = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const outside = (event: Event) => {
      if (!container.current?.contains(event.target as Node)) setOpen(false);
    };
    const other = (event: Event) => {
      if (event.target !== container.current) setOpen(false);
    };
    document.addEventListener("pointerdown", outside, true);
    document.addEventListener("mappindo:menu-open", other);
    container.current?.dispatchEvent(
      new Event("mappindo:menu-open", { bubbles: true }),
    );
    return () => {
      document.removeEventListener("pointerdown", outside, true);
      document.removeEventListener("mappindo:menu-open", other);
    };
  }, [open]);
  const q = query.trim().slice(0, 100);
  const ready = result?.query === q;
  const groups = ready ? result.groups : [];
  const items = groups.flatMap((g) => g.items);
  useEffect(() => {
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const response = await fetch(
          `/api/admin/search?q=${encodeURIComponent(q)}`,
          { signal: controller.signal, cache: "no-store" },
        );
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (!controller.signal.aborted)
          setResult({ query: q, groups: data.groups });
      } catch {
        if (!controller.signal.aborted)
          setResult({
            query: q,
            groups: [],
            error: "No pudimos buscar. Inténtalo de nuevo.",
          });
      }
    }, 200);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [q]);
  useEffect(() => {
    if (active >= 0)
      document
        .getElementById(`${listId}-${active}`)
        ?.scrollIntoView({ block: "nearest" });
  }, [active, listId]);
  const select = (item: Item) => {
    setOpen(false);
    setActive(-1);
    router.push(item.href);
  };
  let index = 0;
  return (
    <div
      ref={container}
      className={styles.autoSearch}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
      }}
    >
      <Search size={18} aria-hidden="true" />
      <label className={styles.srOnly} htmlFor={`${listId}-input`}>
        Buscar en Mappindo
      </label>
      <input
        ref={input}
        id={`${listId}-input`}
        type="search"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={open && q.length >= 2}
        aria-controls={listId}
        aria-activedescendant={
          open && active >= 0 && items[active]
            ? `${listId}-${active}`
            : undefined
        }
        value={query}
        maxLength={100}
        placeholder="Buscar en Mappindo…"
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(event) => {
          setQuery(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            setOpen(false);
            setActive(-1);
          }
          if (event.key === "ArrowDown" || event.key === "ArrowUp") {
            event.preventDefault();
            setOpen(true);
            if (items.length)
              setActive((old) =>
                event.key === "ArrowDown"
                  ? (old + 1) % items.length
                  : old <= 0
                    ? items.length - 1
                    : old - 1,
              );
          }
          if (event.key === "Enter") {
            event.preventDefault();
            if (open && items[active]) select(items[active]);
            else if (q.length >= 2) {
              setOpen(false);
              router.push(`/admin?q=${encodeURIComponent(q)}`);
            }
          }
        }}
      />
      {open && q.length >= 2 && (
        <div className={styles.searchDropdown}>
          <div id={listId} role="listbox" aria-label="Resultados de búsqueda">
            {groups.map((group) => (
              <div role="group" aria-label={group.label} key={group.label}>
                <p className={styles.searchGroup}>{group.label}</p>
                {group.items.map((item) => {
                  const n = index++;
                  return (
                    <div
                      id={`${listId}-${n}`}
                      key={item.id}
                      role="option"
                      aria-selected={active === n}
                      className={styles.suggestion}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseMove={() => setActive(n)}
                      onClick={() => select(item)}
                    >
                      {item.image && (
                        <Image
                          unoptimized
                          src={item.image}
                          width={34}
                          height={34}
                          alt=""
                        />
                      )}
                      <div>
                        <strong>{item.name}</strong>
                        <span>{item.detail}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ))}
          </div>
          {!ready ? (
            <p role="status">Buscando…</p>
          ) : result.error ? (
            <p role="status">{result.error}</p>
          ) : (
            !items.length && (
              <p role="status">No encontramos resultados para “{q}”</p>
            )
          )}
        </div>
      )}
    </div>
  );
}
