"use client";
import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowDown, ArrowUp, Search, X } from "lucide-react";
import { AdminAlert } from "./admin-alert";
import { homeDestinations, type HomeCopy } from "@/modules/content/home";
import styles from "@/app/admin/admin.module.css";

type PlanOption = {
  id: string;
  name: string;
  city: string;
  eligible?: boolean;
};
const fields = [
  ["eyebrow", "Microtitular después de la ciudad", 60],
  ["heading", "Título principal", 100],
  ["headingAccent", "Continuación del título en verde (opcional)", 100],
  ["subtitle", "Subtexto principal", 240],
  ["ctaLabel", "Texto del enlace auxiliar", 40],
  ["plansHeading", "Título del listado de planes", 100],
  ["plansSubtitle", "Texto auxiliar del listado", 120],
] as const;
const destinations = [
  "Listado de planes",
  "Inicio",
  "Guías locales",
  "Guardados",
  "Crear un plan",
];
export function AdminHomeContent({
  initialCopy,
  initialSelected,
  options,
}: {
  initialCopy: HomeCopy;
  initialSelected: PlanOption[];
  options: PlanOption[];
}) {
  const [copy, setCopy] = useState(initialCopy);
  const [selected, setSelected] = useState(initialSelected);
  const [results, setResults] = useState(options);
  const [replacing, setReplacing] = useState<number | null>(null);
  const [busy, setBusy] = useState<"copy" | "featured" | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [feedback, setFeedback] = useState<{
    kind: string;
    ok: boolean;
    text: string;
  } | null>(null);
  const saving = useRef(false);
  const searchInput = useRef<HTMLInputElement>(null);
  const router = useRouter();
  async function save(kind: "copy" | "featured") {
    if (saving.current) return;
    saving.current = true;
    setBusy(kind);
    setFeedback(null);
    try {
      const response = await fetch("/api/admin/content", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          kind === "copy"
            ? { kind, copy }
            : { kind, ids: selected.map((plan) => plan.id) },
        ),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "No se pudo guardar.");
      setFeedback({
        kind,
        ok: true,
        text: "Guardado y registrado. El Home reflejará los cambios al abrirlo o actualizarlo.",
      });
      router.refresh();
    } catch (error) {
      setFeedback({
        kind,
        ok: false,
        text: error instanceof Error ? error.message : "No se pudo guardar.",
      });
    } finally {
      saving.current = false;
      setBusy(null);
    }
  }
  const message = (kind: string) =>
    feedback?.kind === kind && (
      <AdminAlert tone={feedback.ok ? "success" : "critical"}>
        {feedback.text}
      </AdminAlert>
    );
  return (
    <div className={styles.cms}>
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault();
          void save("copy");
        }}
      >
        <h2>Home · Copy principal</h2>
        <p>
          La ciudad y el contador se calculan automáticamente. Estos campos
          editan únicamente el contenido editorial.
        </p>
        <fieldset disabled={busy !== null} className={styles.cmsFields}>
          {fields.map(([key, label, max]) => (
            <label key={key}>
              {label}
              <input
                aria-describedby={key === "plansSubtitle" ? "plans-subtitle-help" : undefined}
                required={key !== "headingAccent"}
                maxLength={max}
                value={copy[key]}
                onChange={(e) => {
                  setFeedback(null);
                  setCopy({ ...copy, [key]: e.target.value });
                }}
              />
              {key === "plansSubtitle" && <small id="plans-subtitle-help">Aparece después del número de planes, por ejemplo: ‘4 planes para descubrir · Precios en pesos colombianos’.</small>}
            </label>
          ))}
          <label>
            Destino del enlace auxiliar
            <select
              value={copy.ctaHref}
              onChange={(e) => {
                setFeedback(null);
                setCopy({ ...copy, ctaHref: e.target.value });
              }}
            >
              {homeDestinations.map((href, i) => (
                <option key={href} value={href}>
                  {destinations[i]}
                </option>
              ))}
            </select>
          </label>
        </fieldset>
        <div>
          <button disabled={busy !== null}>
            {busy === "copy" ? "Guardando…" : "Guardar textos"}
          </button>
        </div>
        {message("copy")}
      </form>
      <section
        className="panel stack"
        aria-labelledby="featured-settings-title"
      >
        <h2 id="featured-settings-title">Home · Planes destacados</h2>
        <p>
          Hasta tres planes, en este orden. La selección es editorial y se
          muestra también al filtrar el catálogo. Con uno o dos no se añaden
          otros planes automáticamente.
        </p>
        <ol className={styles.cmsSlots} aria-label="Orden de planes destacados">
          {selected.map((plan, index) => (
            <li key={plan.id}>
              <div>
                <strong>
                  {index + 1}. {plan.name}
                </strong>
                <p>{plan.city}</p>
                {plan.eligible === false && (
                  <AdminAlert tone="warning">
                    Ya no es elegible. No aparece en Home; quítalo o
                    reemplázalo.
                  </AdminAlert>
                )}
              </div>
              <div className={styles.cmsActions}>
                <button
                  type="button"
                  aria-label={`Subir ${plan.name}`}
                  disabled={busy !== null || index === 0}
                  onClick={() => {
                    const next = [...selected];
                    [next[index - 1], next[index]] = [
                      next[index],
                      next[index - 1],
                    ];
                    setSelected(next);
                    setReplacing(null);
                    setFeedback(null);
                  }}
                >
                  <ArrowUp size={17} />
                </button>
                <button
                  type="button"
                  aria-label={`Bajar ${plan.name}`}
                  disabled={busy !== null || index === selected.length - 1}
                  onClick={() => {
                    const next = [...selected];
                    [next[index + 1], next[index]] = [
                      next[index],
                      next[index + 1],
                    ];
                    setSelected(next);
                    setReplacing(null);
                    setFeedback(null);
                  }}
                >
                  <ArrowDown size={17} />
                </button>
                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => {
                    setReplacing(index);
                    searchInput.current?.focus();
                  }}
                >
                  Reemplazar
                </button>
                <button
                  type="button"
                  aria-label={`Quitar ${plan.name}`}
                  disabled={busy !== null}
                  onClick={() => {
                    setSelected(selected.filter((p) => p.id !== plan.id));
                    setReplacing(null);
                    setFeedback(null);
                  }}
                >
                  <X size={17} />
                </button>
              </div>
            </li>
          ))}
        </ol>
        {!selected.length && (
          <p>
            Sin selección manual: se usarán los planes automáticos del catálogo
            y su estado vacío actual.
          </p>
        )}
        <form
          className={styles.cmsSearch}
          onSubmit={async (e) => {
            e.preventDefault();
            if (searching) return;
            const q = String(new FormData(e.currentTarget).get("q") || "");
            setSearching(true);
            setSearchError("");
            try {
              const response = await fetch(
                `/api/admin/content?q=${encodeURIComponent(q)}`,
              );
              const data = await response.json();
              if (!response.ok)
                throw new Error(data.error || "No se pudo buscar.");
              setResults(data.plans);
            } catch (error) {
              setSearchError(
                error instanceof Error ? error.message : "No se pudo buscar.",
              );
            } finally {
              setSearching(false);
            }
          }}
        >
          <label>
            Buscar un plan publicado
            <input
              ref={searchInput}
              name="q"
              maxLength={100}
              placeholder="Nombre o ciudad"
            />
          </label>
          <button disabled={searching}>
            <Search size={17} />
            {searching ? "Buscando…" : "Buscar"}
          </button>
        </form>
        {searchError && <AdminAlert tone="critical">{searchError}</AdminAlert>}
        {replacing !== null && (
          <p>
            Elige un reemplazo para la posición {replacing + 1}.{" "}
            <button type="button" onClick={() => setReplacing(null)}>
              Cancelar reemplazo
            </button>
          </p>
        )}
        <ul
          className={styles.cmsResults}
          aria-label="Planes publicados disponibles"
        >
          {results.map((plan) => (
            <li key={plan.id}>
              <div>
                <strong>{plan.name}</strong>
                <p>{plan.city}</p>
              </div>
              <button
                type="button"
                disabled={
                  busy !== null ||
                  selected.some((p) => p.id === plan.id) ||
                  (selected.length === 3 && replacing === null)
                }
                onClick={() => {
                  setSelected(
                    replacing === null
                      ? [...selected, plan]
                      : selected.map((p, i) => (i === replacing ? plan : p)),
                  );
                  setReplacing(null);
                  setFeedback(null);
                }}
              >
                {selected.some((p) => p.id === plan.id)
                  ? "Seleccionado"
                  : replacing !== null
                    ? "Usar reemplazo"
                    : "Añadir"}
              </button>
            </li>
          ))}
        </ul>
        {!results.length && (
          <p>No hay planes publicados disponibles para esta búsqueda.</p>
        )}
        <small>
          Hasta 20 resultados. Busca por nombre o ciudad para encontrar otro
          plan.
        </small>
        <div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void save("featured")}
          >
            {busy === "featured" ? "Guardando…" : "Guardar destacados"}
          </button>
        </div>
        {message("featured")}
      </section>
    </div>
  );
}
