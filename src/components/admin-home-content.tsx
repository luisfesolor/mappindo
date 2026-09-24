"use client";
import { Action } from "@/components/action";
import Image from "next/image";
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
  image?: string;
  host?: string;
};
const fields = [
  ["eyebrow", "Microtitular después de la ciudad", 60],
  ["heading", "Título principal", 100],
  ["headingAccent", "Continuación del título con acento (opcional)", 100],
  ["subtitle", "Subtexto principal", 240],
  ["ctaLabel", "Texto del enlace auxiliar", 40],
  ["plansHeading", "Título del listado de planes", 100],
  ["plansSubtitle", "Texto auxiliar del listado", 120],
  ["creatorEyebrow", "Microtitular para creadores", 60],
  ["creatorHeading", "Título para creadores", 100],
  ["creatorText", "Invitación para creadores", 240],
  ["creatorLabel", "Texto del botón para creadores", 40],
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
  mode = "home",
}: {
  mode?: "home" | "featured";
  initialCopy: HomeCopy;
  initialSelected: PlanOption[];
  options: PlanOption[];
}) {
  const [copy, setCopy] = useState(initialCopy);
  const [savedCopy, setSavedCopy] = useState(initialCopy);
  const [savedIds, setSavedIds] = useState(
    initialSelected.map((p) => p.id).join(":"),
  );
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
      if (kind === "copy") setSavedCopy(copy);
      else setSavedIds(selected.map((p) => p.id).join(":"));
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
        hidden={mode !== "home"}
        className="panel stack"
        onInvalidCapture={(e) => {
          const details = (e.target as HTMLElement).closest("details");
          if (details) details.open = true;
        }}
        onSubmit={(e) => {
          e.preventDefault();
          void save("copy");
        }}
      >
        <h2>Inicio · Contenido editorial</h2>
        <p>
          La ciudad y el contador se calculan automáticamente. Estos campos
          editan únicamente el contenido editorial.
        </p>
        <fieldset disabled={busy !== null} className={styles.cmsFields}>
          {[
            {
              title: "Hero principal",
              description:
                "La bienvenida, arriba del buscador. La ciudad se actualiza automáticamente.",
              keys: [
                "eyebrow",
                "heading",
                "headingAccent",
                "subtitle",
                "ctaLabel",
              ],
            },
            {
              title: "Listado de planes",
              description:
                "El encabezado del catálogo. El contador de planes es automático.",
              keys: ["plansHeading", "plansSubtitle"],
            },
            {
              title: "Invitación para creadores",
              description:
                "La invitación para compartir un recorrido, al final del Home.",
              keys: [
                "creatorEyebrow",
                "creatorHeading",
                "creatorText",
                "creatorLabel",
              ],
            },
          ].map((group) => (
            <details
              key={group.title}
              name="home-editorial"
              className={styles.cmsBlock}
            >
              <summary className={styles.cmsSummary}>
                <span>
                  <strong>{group.title}</strong>
                  <span className={styles.cmsExcerpt}>
                    {group.keys.includes("heading")
                      ? [copy.heading, copy.headingAccent]
                          .filter(Boolean)
                          .join(" ")
                      : group.keys.includes("plansHeading")
                        ? copy.plansHeading
                        : `${copy.creatorVisible ? "Visible" : "Oculta"} · ${copy.creatorHeading}`}
                  </span>
                </span>
                <span className={styles.cmsEdit}>Editar</span>
              </summary>
              <div className={styles.cmsSectionFields}>
                <p>{group.description}</p>
                {fields
                  .filter(([key]) => group.keys.includes(key))
                  .map(([key, label, max]) => (
                    <div
                      key={key}
                      data-wide={
                        [
                          "subtitle",
                          "plansSubtitle",
                          "creatorText",
                          "ctaLabel",
                        ].includes(key) || undefined
                      }
                    >
                      <label>
                        {label}
                        <input
                          aria-describedby={
                            key === "plansSubtitle"
                              ? "plans-subtitle-help"
                              : undefined
                          }
                          required={key !== "headingAccent"}
                          maxLength={max}
                          value={copy[key]}
                          onChange={(e) => {
                            setFeedback(null);
                            setCopy({ ...copy, [key]: e.target.value });
                          }}
                        />
                        {key === "plansSubtitle" && (
                          <small id="plans-subtitle-help">
                            Aparece después del número de planes, por ejemplo:
                            ‘4 planes para descubrir · Precios en pesos
                            colombianos’.
                          </small>
                        )}
                      </label>
                      {key === "ctaLabel" && (
                        <label>
                          Destino del enlace auxiliar
                          <select
                            value={copy.ctaHref}
                            onChange={(e) =>
                              setCopy({ ...copy, ctaHref: e.target.value })
                            }
                          >
                            {homeDestinations.map((href, i) => (
                              <option key={href} value={href}>
                                {destinations[i]}
                              </option>
                            ))}
                          </select>
                        </label>
                      )}
                    </div>
                  ))}
                {group.keys.includes("creatorLabel") && (
                  <>
                    <label>
                      Destino del botón para creadores
                      <select
                        value={copy.creatorHref}
                        onChange={(e) =>
                          setCopy({ ...copy, creatorHref: e.target.value })
                        }
                      >
                        {homeDestinations.map((href, i) => (
                          <option key={href} value={href}>
                            {destinations[i]}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      <input
                        type="checkbox"
                        checked={copy.creatorVisible}
                        onChange={(e) =>
                          setCopy({ ...copy, creatorVisible: e.target.checked })
                        }
                      />{" "}
                      Mostrar invitación para creadores
                    </label>
                  </>
                )}
              </div>
            </details>
          ))}
        </fieldset>
        <p role="status">
          {busy === "copy"
            ? "Guardando…"
            : JSON.stringify(copy) !== JSON.stringify(savedCopy)
              ? "Cambios sin guardar"
              : "Sin cambios pendientes"}
        </p>
        <div>
          <Action variant="primary" disabled={busy !== null}>
            {busy === "copy" ? "Guardando…" : "Guardar textos"}
          </Action>
        </div>
        {message("copy")}
      </form>
      <section
        hidden={mode !== "featured"}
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
                {plan.image && (
                  <Image
                    className={styles.editorialThumb}
                    src={plan.image}
                    alt=""
                    width={96}
                    height={60}
                    unoptimized
                  />
                )}
                <strong>
                  Posición {index + 1} · {plan.name}
                </strong>
                <p>
                  {plan.city}
                  {plan.host ? ` · ${plan.host}` : ""}
                </p>
                {plan.eligible === false && (
                  <AdminAlert tone="warning">
                    Ya no es elegible. No aparece en Home; quítalo o
                    reemplázalo.
                  </AdminAlert>
                )}
              </div>
              <div className={styles.cmsActions}>
                <Action variant="text"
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
                </Action>
                <Action variant="text"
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
                </Action>
                <Action variant="secondary"
                  type="button"
                  disabled={busy !== null}
                  onClick={() => {
                    setReplacing(index);
                    searchInput.current?.focus();
                  }}
                >
                  Reemplazar
                </Action>
                <Action variant="text"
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
                </Action>
              </div>
            </li>
          ))}
        </ol>
        {selected.length < 3 && (
          <p>
            Posiciones disponibles:{" "}
            {Array.from(
              { length: 3 - selected.length },
              (_, i) => selected.length + i + 1,
            ).join(", ")}
          </p>
        )}
        {!selected.length && (
          <p>
            Sin selección manual: se usarán los planes automáticos del catálogo
            y su estado vacío actual.
          </p>
        )}
        <h3>Buscar planes para añadir</h3>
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
          <Action variant="primary" disabled={searching}>
            <Search size={17} />
            {searching ? "Buscando…" : "Buscar"}
          </Action>
        </form>
        {searchError && <AdminAlert tone="critical">{searchError}</AdminAlert>}
        {replacing !== null && (
          <p>
            Elige un reemplazo para la posición {replacing + 1}.{" "}
            <Action variant="text" type="button" onClick={() => setReplacing(null)}>
              Cancelar reemplazo
            </Action>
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
              <Action variant="secondary"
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
              </Action>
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
          <Action variant="primary"
            type="button"
            disabled={busy !== null}
            onClick={() => void save("featured")}
          >
            {busy === "featured" ? "Guardando…" : "Guardar destacados"}
          </Action>
        </div>
        <p role="status">
          {busy === "featured"
            ? "Guardando…"
            : selected.map((p) => p.id).join(":") !== savedIds
              ? "Cambios sin guardar"
              : "Sin cambios pendientes"}
        </p>
        {message("featured")}
      </section>
    </div>
  );
}
