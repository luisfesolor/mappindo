"use client";
import { Action } from "./action";
import {
  useState,
  useRef,
  useEffect,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import Link from "next/link";
import { HeaderBrand } from "./header-brand";
import { StickySiteHeader } from "./sticky-site-header";
import { useRouter } from "next/navigation";
import dynamic from "next/dynamic";
import { MeetingPlaceSearch } from "./meeting-place-search";
import { MappindoSelect } from "./mappindo-select";
import { AccentEnding } from "./accent-dot";
import { hasLocation, manualPlacePatch, placePatch, type MapPlace } from "@/modules/maps/types";
import {
  patchStop,
  reorderStops,
  removeStop,
} from "@/modules/maps/stop-editor";
import { PlanLivePreview } from "./plan-live-preview";
import styles from "./plan-studio.module.css";
import {
  readResumeStep,
  resolvePlanStep,
  storeResumeStep,
  clearResumeStep,
} from "@/modules/tours/resume-step";
import { stopInput } from "@/modules/tours/schema";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  MapPin,
  Plus,
  Trash2,
  ChevronUp,
  ChevronDown,
  PackageCheck,
  CircleX,
  Backpack,
  CalendarX,
  Clock,
  Users,
  Route,
} from "lucide-react";
import { DurationControl, PriceControl, GroupControl } from "./tour-controls";
import { Upload } from "./upload";
import { StatusButton } from "./status-button";
import { ProviderTermsPrompt } from "./provider-terms-prompt";
import { Language, Languages } from "./languages";
import { languages } from "@/modules/providers/schema";
import { categoryIds, categoryLabels } from "@/modules/tours/categories";
import { categoryIcons as icons } from "@/modules/tours/category-icons";
import {
  initialPlanDraft,
  blankPlan,
  cityOptions,
  planSteps,
  planStepError,
  savedPlanSteps,
  canNavigatePlanStep,
} from "@/modules/tours/wizard";
import type { TourDraft, StopInput } from "@/modules/tours/schema";
const MeetingPointMap = dynamic(() => import("./meeting-point-map"), {
  ssr: false,
  loading: () => <p role="status">Cargando mapa…</p>,
});
const intros = [
  "Ponle nombre, elige el lugar y dale una primera imagen.",
  "Cuenta cómo será el plan y cuánto tiempo compartirán.",
  "Define un grupo cómodo y un precio claro.",
  "Ayuda a que cada persona sepa qué esperar.",
  "Empieza por el punto de encuentro y ordena tus paradas.",
  "Así queda tu plan. Puedes volver a editar cualquier parte.",
];
const stepTitles = [
  "Dale identidad a tu plan",
  "¿Cómo se vive este plan?",
  "Define el tamaño del grupo y el precio",
  "Deja claro qué incluye",
  "Diseña tu recorrido",
  "Tu plan, como lo verá un viajero",
];
type Provider = {
  displayName?: string;
  type: string;
  verifications: { kind: string; status: string }[];
};
const subscribeResume = (notify: () => void) => {
  window.addEventListener("storage", notify);
  return () => window.removeEventListener("storage", notify);
};
export function TourBuilder({
  initial,
  id,
  coverUrl = "",
  initialStep,
  initialStatus = "DRAFT",
  publicHref,
  provider,
  account,
  catalogChoices,
}: {
  initial?: TourDraft;
  id?: string;
  coverUrl?: string;
  initialStep?: number;
  initialStatus?: "DRAFT" | "PUBLISHED" | "PAUSED";
  publicHref?: string;
  provider: Provider;
  account: ReactNode;
  catalogChoices?: { categories: { id: string; active: boolean; sortOrder: number }[]; cities: { name: string; active: boolean; sortOrder: number }[] };
}) {
  const selectableCategories = catalogChoices?.categories
    .filter((item) => item.active || item.id === initial?.categoryId)
    .map((item) => item.id as (typeof categoryIds)[number]) ?? [...categoryIds];
  const selectableCities = catalogChoices?.cities
    .filter((item) => item.active || item.name === initial?.city)
    .map((item) => item.name) ?? [...cityOptions];
  const router = useRouter();
  const [saved, setSaved] = useState<TourDraft | undefined>(initial);
  const [planHref, setPlanHref] = useState(publicHref);
  const [saveFailed, setSaveFailed] = useState(false);
  const [errorField, setErrorField] = useState("");
  const retry = useRef<{ next?: number; publish: boolean; exit: boolean }>({
    publish: false,
    exit: false,
  });
  const errorBox = useRef<HTMLParagraphElement>(null);
  const [data, setData] = useState<TourDraft>(() => ({
    ...initialPlanDraft(initial),
    ...(!initial ? { city: selectableCities[0] ?? "", categoryId: selectableCategories[0] ?? "culture" } : {}),
  })),
    [visitedStep, setStep] = useState<number>(),
    [tourId, setTourId] = useState(id),
    [cover, setCover] = useState(coverUrl),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [pendingPhoto, setPendingPhoto] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [dirty, setDirty] = useState(false),
    [published, setPublished] = useState(initialStatus === "PUBLISHED"),
    [savedStatus, setSavedStatus] = useState(initialStatus);
  const [providerTermsId, setProviderTermsId] = useState("");
  const restoredStep = useSyncExternalStore(
    subscribeResume,
    () =>
      resolvePlanStep(
        initialStep,
        id ? readResumeStep(id) : undefined,
        initialStatus,
        initialPlanDraft(initial),
      ),
    () =>
      resolvePlanStep(
        initialStep,
        undefined,
        initialStatus,
        initialPlanDraft(initial),
      ),
  );
  const step = visitedStep ?? restoredStep;
  const [stopKeys, setStopKeys] = useState(() =>
    initialPlanDraft(initial).stops.map((_, i) => `stop-${i}`),
  );
  const nextStopKey = useRef(stopKeys.length);
  const [activeKey, setActiveKey] = useState(stopKeys[0] ?? "");
  const [suggestedPlaces, setSuggestedPlaces] = useState<Record<string, MapPlace>>({});
  const mapPanel = useRef<HTMLElement>(null);
  const stopCards = useRef(new Map<string, HTMLLIElement>());
  function activate(key: string, source: "card" | "pin" | "locate" = "card") {
    setActiveKey(key);
    if (source === "pin") {
      stopCards.current
        .get(key)
        ?.scrollIntoView({ block: "nearest", behavior: "auto" });
      stopCards.current
        .get(key)
        ?.querySelector<HTMLButtonElement>("[data-locate]")
        ?.focus({ preventScroll: true });
    }
    if (source === "locate")
      mapPanel.current?.scrollIntoView({ block: "center", behavior: "auto" });
  }
  function reorder(from: number, to: number) {
    const next = reorderStops(data.stops, stopKeys, from, to);
    setStopKeys(next.keys);
    update({ stops: next.stops });
  }
  const heading = useRef<HTMLHeadingElement>(null),
    lock = useRef(false);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => {
      if (dirty || pendingPhoto) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty, pendingPhoto]);
  function update(patch: Partial<TourDraft>) {
    setData((old) => ({ ...old, ...patch }));
    setDirty(true);
    setMessage("");
    setSaveFailed(false);
    setPublished(false);
    setError("");
    setErrorField("");
  }
  function move(n: number) {
    if (tourId) storeResumeStep(tourId, n);
    setStep(n);
    setError("");
    setErrorField("");
    if (tourId)
      window.history.replaceState(
        null,
        "",
        `/provider/experiences/${tourId}?step=${n + 1}`,
      );
    requestAnimationFrame(() => heading.current?.focus());
  }
  async function save(
    next?: number,
    publish = false,
    patch?: Partial<TourDraft>,
    exit = false,
  ) {
    if (lock.current) return;
    const draft = { ...data, ...patch };
    const issue = planStepError(
      draft,
      publish ? 5 : next !== undefined ? step : 0,
    );
    if (issue) {
      setError(issue.message);
      setErrorField(issue.field);
      requestAnimationFrame(() => errorBox.current?.focus());
      return;
    }
    retry.current = { next, publish, exit };
    setSaveFailed(false);
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const r = await fetch(tourId ? `/api/tours/${tourId}` : "/api/tours", {
        method: tourId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const result = await r.json();
      if (!r.ok) throw Error(result.error);
      setTourId(result.id);
      if (result.citySlug && result.slug)
        setPlanHref(`/experiences/${result.citySlug}/${result.slug}`);
      storeResumeStep(result.id, next ?? step);
      setDirty(false);
      setSaved(draft);
      setPublished(false);
      setSavedStatus("DRAFT");
      setData((old) => ({
        ...old,
        coverUploadId: undefined,
        removeCover: undefined,
      }));
      window.history.replaceState(
        null,
        "",
        `/provider/experiences/${result.id}?step=${(next ?? step) + 1}`,
      );
      setMessage("Borrador guardado. Puedes volver cuando quieras.");
      if (publish) {
        const p = await fetch(`/api/tours/${result.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: "PUBLISHED" }),
        });
        const body = await p.json();
        if (body.providerTermsVersionId) {
          setProviderTermsId(body.providerTermsVersionId);
          setMessage("Lee y acepta los términos vigentes para publicar.");
          return;
        }
        if (!p.ok) throw Error(body.error);
        setPublished(true);
        clearResumeStep(result.id);
        setSavedStatus("PUBLISHED");
        setMessage("Plan publicado. Ya está disponible para descubrirlo.");
      }
      if (exit) router.push("/provider#tours");
      if (next !== undefined) {
        setStep(next);
        requestAnimationFrame(() => heading.current?.focus());
      }
    } catch (e) {
      setSaveFailed(true);
      requestAnimationFrame(() => errorBox.current?.focus());
      setError(
        e instanceof Error
          ? e.message
          : "No pudimos guardar. Tus cambios siguen aquí; vuelve a intentarlo.",
      );
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  function stopChange(i: number, patch: Partial<StopInput>) {
    activate(stopKeys[i]);
    if ("latitude" in patch || "longitude" in patch || "address" in patch) {
      setSuggestedPlaces((old) => {
        const next = { ...old };
        delete next[`${data.city}:${stopKeys[i]}`];
        return next;
      });
    }
    update({ stops: patchStop(data.stops, stopKeys, stopKeys[i], patch) });
  }

  const identity = provider.verifications.some(
      (v) => v.kind === "IDENTITY" && v.status === "APPROVED",
    ),
    professional =
      provider.type !== "PROFESSIONAL_GUIDE" ||
      provider.verifications.some(
        (v) => v.kind === "PROFESSIONAL" && v.status === "APPROVED",
      );
  const missing = [
    ...(!identity ? ["Tu identidad necesita estar aprobada."] : []),
    ...(!professional
      ? ["Tu acreditación profesional necesita estar aprobada."]
      : []),
    ...(!cover ? ["Agrega una foto de portada al plan."] : []),
  ];
  const disabled = busy || uploading || pendingPhoto;
  const completed = savedPlanSteps(saved);
  const saveState = busy
    ? "Guardando…"
    : uploading
      ? "Subiendo portada…"
      : pendingPhoto
        ? "Foto pendiente de subir"
        : saveFailed
          ? "No se pudo guardar"
          : dirty
            ? "Cambios sin guardar"
            : message
              ? published
                ? "Plan publicado"
                : "Cambios guardados"
              : tourId
                ? savedStatus === "DRAFT"
                  ? "Guardado"
                  : "Cambios guardados"
                : "Sin guardar todavía";
  const draftHeadingState = !tourId
    ? "Sin guardar todavía"
    : dirty || pendingPhoto
      ? "Cambios sin guardar"
      : "Guardado";
  const textArea = (
    key:
      | "description"
      | "includes"
      | "excludes"
      | "recommendations"
      | "cancellationPolicy",
    label: string,
    placeholder: string,
    max: number,
  ) => (
    <label
      className={key === "description" ? undefined : styles.conditionField}
    >
      <span className={styles.fieldLabel}>
        {key !== "description" &&
          (() => {
            const Icon = {
              includes: PackageCheck,
              excludes: CircleX,
              recommendations: Backpack,
              cancellationPolicy: CalendarX,
            }[key];
            return <Icon size={20} aria-hidden="true" />;
          })()}
        {label}
      </span>
      <textarea
        rows={key === "description" ? 6 : 3}
        aria-describedby={`${key}-help${errorField === key ? " builder-error" : ""}`}
        aria-invalid={errorField === key || undefined}
        value={data[key]}
        maxLength={max}
        placeholder={placeholder}
        onChange={(e) => update({ [key]: e.target.value })}
      />
      <small id={`${key}-help`}>
        {key === "recommendations"
          ? "Opcional. Ayuda a preparar la salida."
          : "Obligatorio para publicar."}{" "}
        Máximo {max.toLocaleString("es-CO")} caracteres.
      </small>
    </label>
  );
  const coverUploader = (
    <Upload
      kind="PHOTO"
      tourId={tourId}
      currentUrl={cover}
      onBusy={setUploading}
      onSelectionPending={setPendingPhoto}
      onRemove={() => {
        setCover("");
        update({ removeCover: true, coverUploadId: undefined });
      }}
      onUploaded={async (uploadId, url) => {
        setCover(url);
        const patch = { coverUploadId: uploadId, removeCover: false };
        update(patch);
        if (step === 5) await save(undefined, false, patch);
      }}
    />
  );
  return (
    <div className={styles.shell} aria-busy={busy}>
        <StickySiteHeader variant="creator">
          <HeaderBrand />
          <div className="header-actions">
            {!published && (
              <button
                className="button secondary"
                disabled={disabled}
                onClick={() => save(undefined, false, undefined, true)}
              >
                Guardar y salir
              </button>
            )}
            {account}
          </div>
        </StickySiteHeader>
      <div className={styles.studio}>
        <div className={styles.title}>
          <Link
            className={styles.backToPlans}
            href="/provider#tours"
            onClick={(e) => {
              if (dirty || pendingPhoto) {
                e.preventDefault();
                setError(
                  "Tienes cambios pendientes. Usa Guardar y salir para conservarlos.",
                );
                requestAnimationFrame(() => errorBox.current?.focus());
              }
            }}
          >
            <ArrowLeft size={16} /> Mis planes
          </Link>
          <h1>
            <AccentEnding text={data.name.trim() || "Crea tu próximo plan"} />
          </h1>
          <div className={styles.titleMeta}>
            <span className={styles.statusBadge} data-status={savedStatus}>
              {
                {
                  DRAFT: "Borrador",
                  PUBLISHED: "Publicado",
                  PAUSED: "Pausado",
                }[savedStatus]
              }
            </span>
            {savedStatus === "DRAFT" ? (
              <span className={styles.draftContext} role="status">
                {draftHeadingState}
              </span>
            ) : (
              tourId && (
                <div className={styles.planManagement}>
                  <StatusButton
                    id={tourId}
                    status={savedStatus === "PUBLISHED" ? "PAUSED" : "PUBLISHED"}
                  />
                </div>
              )
            )}
          </div>
        </div>
        <nav className={styles.progress} aria-label="Progreso del creador">
          <div className={styles.macro}>
            {["IMAGINA", "ORGANIZA", "TRAZA Y PUBLICA"].map((label, i) => (
              <span key={label} data-active={Math.floor(step / 2) === i}>
                {label}
              </span>
            ))}
          </div>
          <ol>
            {planSteps.map((label, i) => (
              <li
                key={label}
                aria-current={i === step ? "step" : undefined}
                data-complete={completed[i]}
              >
                <span className={styles.stepNumber}>
                  {completed[i] && i !== step ? <Check size={16} /> : i + 1}
                </span>
                <button
                  type="button"
                  className="secondary"
                  disabled={
                    disabled || !canNavigatePlanStep(i, step, data, savedStatus)
                  }
                  aria-current={i === step ? "step" : undefined}
                  onClick={() => move(i)}
                >
                  {label}
                </button>
              </li>
            ))}
          </ol>
          <div className={styles.mobileProgress}>
            <MappindoSelect label="Etapa del plan" value={String(step)} disabled={disabled} onValueChange={(value) => move(Number(value))} options={planSteps.map((name, i) => ({
              value: String(i), label: `${i + 1} de 6 · ${name}`,
              disabled: !canNavigatePlanStep(i, step, data, savedStatus),
            }))} />
          </div>
        </nav>
        <div className={styles.grid}>
          <section
            className={styles.editor}
            aria-labelledby="studio-step-title"
          >
            <div className="wizard-heading">
              <h2 id="studio-step-title" ref={heading} tabIndex={-1}>
                {stepTitles[step]}
              </h2>
              <p>{intros[step]}</p>
            </div>
            <fieldset
              className="wizard-editing"
              disabled={busy}
              aria-describedby={error ? "builder-error" : undefined}
            >
              <div className="wizard-stage" key={step}>
                {step === 0 && (
                  <div className="wizard-fields">
                    <label>
                      ¿Cómo se llama tu plan?
                      <input
                        value={data.name}
                        maxLength={120}
                        aria-describedby={`plan-name-help${errorField === "name" ? " builder-error" : ""}`}
                        aria-invalid={errorField === "name" || undefined}
                        placeholder="Ej. Café y sabores por La Candelaria"
                        onChange={(e) => update({ name: e.target.value })}
                      />
                      <small id="plan-name-help">
                        {data.name.length}/120 · Entre 8 y 120 caracteres. Un
                        nombre breve ayuda a recordarlo.
                      </small>
                    </label>
                    <div className="columns">
                      <label>
                        Ciudad
                        <input
                          list="builder-cities"
                          aria-invalid={errorField === "city" || undefined}
                          aria-describedby={
                            errorField === "city" ? "builder-error" : undefined
                          }
                          value={data.city}
                          maxLength={100}
                          onChange={(e) => update({ city: e.target.value })}
                        />
                        <datalist id="builder-cities">
                          {[...new Set([...selectableCities, data.city])]
                            .filter(Boolean)
                            .map((c) => (
                              <option key={c} value={c} />
                            ))}
                        </datalist>
                      </label>
                      <label>
                        ¿En qué zona ocurre?
                        <input
                          value={data.area}
                          maxLength={100}
                          placeholder="Ej. La Candelaria"
                          onChange={(e) => update({ area: e.target.value })}
                        />
                      </label>
                    </div>
                    <fieldset>
                      <legend>¿Qué tipo de plan es?</legend>
                      <div className="category-choices">
                        {selectableCategories.map((c) => {
                          const Icon = icons[c];
                          return (
                            <label
                              key={c}
                              className={
                                data.categoryId === c ? "selected" : ""
                              }
                            >
                              <input
                                type="radio"
                                name="plan-category"
                                checked={data.categoryId === c}
                                onChange={() => update({ categoryId: c })}
                              />
                              <Icon size={22} />
                              <span>{categoryLabels[c]}</span>
                              <Check
                                className={styles.choiceCheck}
                                size={16}
                                aria-hidden="true"
                              />
                            </label>
                          );
                        })}
                      </div>
                    </fieldset>
                  </div>
                )}
                {step === 1 && (
                  <div className="wizard-fields">
                    <DurationControl
                      value={data.durationMinutes}
                      onChange={(n) => update({ durationMinutes: n })}
                    />
                    {textArea(
                      "description",
                      "Cuéntales qué van a hacer",
                      "Describe el plan como se lo contarías a alguien que acaba de preguntarte qué van a hacer.",
                      10000,
                    )}
                    <fieldset>
                      <legend>¿En qué idiomas compartirán?</legend>
                      <div className="language-options">
                        {languages.map((l) => (
                          <label
                            key={l}
                            className={
                              data.languages.includes(l) ? "selected" : ""
                            }
                          >
                            <input
                              type="checkbox"
                              checked={data.languages.includes(l)}
                              onChange={(e) =>
                                update({
                                  languages: e.target.checked
                                    ? [...data.languages, l]
                                    : data.languages.filter(
                                        (code) => code !== l,
                                      ),
                                })
                              }
                            />
                            <Language code={l} fullName />
                            <Check
                              className={styles.choiceCheck}
                              size={16}
                              aria-hidden="true"
                            />
                          </label>
                        ))}
                      </div>
                    </fieldset>
                  </div>
                )}
                {step === 2 && (
                  <div className="wizard-fields">
                    <GroupControl
                      min={data.minGuests}
                      max={data.maxGuests}
                      onChange={update}
                    />
                    <PriceControl
                      error={errorField === "priceCop"}
                      value={data.priceCop}
                      onChange={(n) => update({ priceCop: n })}
                    />
                  </div>
                )}
                {step === 3 && (
                  <div className="wizard-fields">
                    {textArea(
                      "includes",
                      "Incluye",
                      "Ej. Cata de 4 cervezas artesanales, guía durante el recorrido y entrada al lugar.",
                      2000,
                    )}
                    <div>
                      <h3>Lo que deben tener en cuenta</h3>
                      {textArea(
                        "excludes",
                        "No está incluido",
                        "Ej. Comidas adicionales, transporte hasta el punto de encuentro o compras personales.",
                        2000,
                      )}
                    </div>
                    <div>
                      <h3>Antes de salir</h3>
                      {textArea(
                        "recommendations",
                        "Recomendaciones · opcional",
                        "Ej. Lleva zapatos cómodos, chaqueta ligera y llega 10 minutos antes.",
                        2000,
                      )}
                    </div>
                    {textArea(
                      "cancellationPolicy",
                      "Si necesitan cancelar",
                      "Explica con cuánto tiempo pueden avisar y qué condiciones aplican.",
                      3000,
                    )}
                  </div>
                )}
                {step === 4 && (
                  <div>
                    <ol className="wizard-stops">
                      {data.stops.map((s, i) => (
                        <li
                          key={stopKeys[i]}
                          ref={(node) => {
                            if (node) stopCards.current.set(stopKeys[i], node);
                            else stopCards.current.delete(stopKeys[i]);
                          }}
                          data-active={activeKey === stopKeys[i]}
                          onClick={() => activate(stopKeys[i])}
                          onFocus={() => activate(stopKeys[i])}
                        >
                          <span className="stop-node" aria-hidden="true">
                            {i + 1}
                          </span>
                          <fieldset>
                            <legend>
                              {i === 0
                                ? "Punto de encuentro"
                                : `Parada ${i + 1}`}
                            </legend>
                            <p className={styles.stopState}>
                              {stopInput.safeParse(s).success && hasLocation(s)
                                ? "Parada completa"
                                : "Parada por completar"}
                            </p>
                            <button
                              data-locate
                              type="button"
                              className="secondary"
                              aria-pressed={activeKey === stopKeys[i]}
                              onClick={(e) => {
                                e.stopPropagation();
                                activate(stopKeys[i], "locate");
                              }}
                            >
                              <MapPin size={16} />
                              {activeKey === stopKeys[i]
                                ? "Editando esta parada · Ver mapa"
                                : "Ubicar en el mapa"}
                            </button>
                            <MeetingPlaceSearch
                              key={`${data.city}:${s.latitude}:${s.longitude}:${s.address}`}
                              city={data.city}
                              confirmed={
                                hasLocation(s) ? s.address || s.name : ""
                              }
                              disabled={busy}
                              onSelect={(place, query) => {
                                stopChange(i, placePatch(s.name, place, s.address, query));
                                if (place.match === "approximate" || place.kind === "road") {
                                  setSuggestedPlaces((old) => ({ ...old, [`${data.city}:${stopKeys[i]}`]: place }));
                                  activate(stopKeys[i], "locate");
                                }
                              }}
                              onManual={(query) => {
                                stopChange(i, manualPlacePatch(s.name, s.address, query));
                                activate(stopKeys[i], "locate");
                              }}
                            />
                            <label>
                              {i === 0
                                ? "¿Dónde se encuentran?"
                                : "Nombre de la parada"}
                              <input
                                value={s.name}
                                maxLength={100}
                                placeholder="Ej. Entrada principal de la Plaza de Bolívar"
                                onChange={(e) =>
                                  stopChange(i, { name: e.target.value })
                                }
                              />
                            </label>
                            <div className={styles.stopDetails}>
                              <label>
                                ¿Qué harán aquí? · opcional
                                <textarea
                                  value={s.description}
                                  maxLength={1000}
                                  onChange={(e) =>
                                    stopChange(i, {
                                      description: e.target.value,
                                    })
                                  }
                                />
                              </label>
                              <label>
                                Tiempo en esta parada · minutos
                                <input
                                  type="text"
                                  inputMode="numeric"
                                  value={s.durationMinutes}
                                  maxLength={4}
                                  onChange={(e) =>
                                    stopChange(i, {
                                      durationMinutes: Number(
                                        e.target.value.replace(/\D/g, ""),
                                      ),
                                    })
                                  }
                                />
                              </label>
                              <>
                                <label>
                                  Dirección o referencia · opcional
                                  <input
                                    value={s.address}
                                    maxLength={500}
                                    onChange={(e) =>
                                      stopChange(i, { address: e.target.value })
                                    }
                                  />
                                </label>
                                <p
                                  role="status"
                                  className={styles.locationState}
                                  data-confirmed={hasLocation(s)}
                                >
                                  {hasLocation(s)
                                    ? "Ubicación confirmada"
                                    : "Ubicación por confirmar"}
                                </p>
                                {(s.latitude !== null ||
                                  s.longitude !== null) && (
                                  <button
                                    type="button"
                                    className="secondary"
                                    onClick={() =>
                                      stopChange(i, {
                                        latitude: null,
                                        longitude: null,
                                      })
                                    }
                                  >
                                    Quitar ubicación
                                  </button>
                                )}
                              </>
                            </div>
                            <details>
                              <summary>Ubicación de la parada</summary>
                              <p>
                                Si conoces su ubicación exacta, puedes ajustarla
                                aquí. Estos datos no se muestran en la página
                                pública.
                              </p>
                              <div className="columns">
                                {(["latitude", "longitude"] as const).map(
                                  (k) => (
                                    <label key={k}>
                                      {k === "latitude"
                                        ? "Latitud"
                                        : "Longitud"}
                                      <input
                                        type="number"
                                        step="any"
                                        min={k === "latitude" ? -90 : -180}
                                        max={k === "latitude" ? 90 : 180}
                                        value={s[k] ?? ""}
                                        onChange={(e) =>
                                          stopChange(i, {
                                            [k]:
                                              e.target.value === ""
                                                ? null
                                                : Number(e.target.value),
                                          })
                                        }
                                      />
                                    </label>
                                  ),
                                )}
                              </div>
                            </details>
                            <div className="stop-actions">
                              <button
                                className="secondary"
                                aria-label={`Subir parada ${i + 1}`}
                                disabled={!i}
                                onClick={() => reorder(i, i - 1)}
                              >
                                <ChevronUp size={16} />
                                Subir
                              </button>
                              <button
                                className="secondary"
                                aria-label={`Bajar parada ${i + 1}`}
                                disabled={i === data.stops.length - 1}
                                onClick={() => reorder(i, i + 1)}
                              >
                                <ChevronDown size={16} />
                                Bajar
                              </button>
                              <button
                                className="secondary"
                                aria-label={`Eliminar parada ${i + 1}`}
                                disabled={data.stops.length === 1}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const next = removeStop(
                                    data.stops,
                                    stopKeys,
                                    stopKeys[i],
                                    activeKey,
                                  );
                                  setStopKeys(next.keys);
                                  setActiveKey(next.active);
                                  update({ stops: next.stops });
                                }}
                              >
                                <Trash2 size={16} />
                                Eliminar
                              </button>
                            </div>
                          </fieldset>
                        </li>
                      ))}
                    </ol>
                    <button
                      className="secondary"
                      disabled={data.stops.length >= 30}
                      onClick={() => {
                        const key = `stop-${nextStopKey.current++}`;
                        setStopKeys([...stopKeys, key]);
                        setActiveKey(key);
                        update({
                          stops: [...data.stops, { ...blankPlan.stops[0] }],
                        });
                      }}
                    >
                      <Plus size={17} />
                      Agregar parada
                    </button>
                  </div>
                )}
                {step === 5 && (
                  <div className="wizard-review">
                    <PlanLivePreview
                      mode="traveler"
                      data={data}
                      cover={cover}
                      creator={provider.displayName}
                    />
                    {[
                      [
                        0,
                        "Lo básico",
                        <>
                          <h3>{data.name}</h3>
                          <p>
                            <MapPin size={15} />
                            {data.city}
                            {data.area ? ` · ${data.area}` : ""}
                          </p>
                          <p>{categoryLabels[data.categoryId]}</p>
                        </>,
                      ],
                      [
                        1,
                        "Detalles",
                        <>
                          <p>{data.durationMinutes} minutos</p>
                          <p>{data.description}</p>
                          <Languages codes={data.languages} />
                        </>,
                      ],
                      [
                        2,
                        "Tu grupo y el precio",
                        <p key="group">
                          De {data.minGuests} a {data.maxGuests} personas ·{" "}
                          <strong>
                            ${data.priceCop.toLocaleString("es-CO")} COP por
                            persona
                          </strong>
                        </p>,
                      ],
                      [
                        3,
                        "Lo que hace parte del plan",
                        <>
                          <p>
                            <strong>Incluye:</strong> {data.includes}
                          </p>
                          <p>
                            <strong>No está incluido:</strong> {data.excludes}
                          </p>
                          {data.recommendations && (
                            <p>
                              <strong>Antes de salir:</strong>{" "}
                              {data.recommendations}
                            </p>
                          )}
                          <p>
                            <strong>Cancelaciones:</strong>{" "}
                            {data.cancellationPolicy}
                          </p>
                        </>,
                      ],
                      [
                        4,
                        "Tu recorrido",
                        <ol key="route">
                          {data.stops.map((s, i) => (
                            <li key={i}>
                              <strong>
                                {s.name || "Parada por completar"}
                              </strong>
                              {i === 0 ? " · Punto de encuentro" : ""}
                              <p>{s.description}</p>
                              {s.address && <p>{s.address}</p>}
                              <p>{hasLocation(s) ? "Ubicación confirmada en el mapa" : "Ubicación por confirmar"}</p>
                              <small>{s.durationMinutes} min</small>
                            </li>
                          ))}
                        </ol>,
                      ],
                    ].map(([n, title, content]) => (
                      <section key={String(title)}>
                        <div className="review-heading">
                          <h3>
                            {
                              [
                                <MapPin key="basic" size={20} />,
                                <Clock key="details" size={20} />,
                                <Users key="group" size={20} />,
                                <PackageCheck key="includes" size={20} />,
                                <Route key="route" size={20} />,
                              ][Number(n)]
                            }
                            {title}
                          </h3>
                          <button
                            className="secondary"
                            disabled={disabled}
                            aria-label={`Editar ${title}`}
                            onClick={() => move(Number(n))}
                          >
                            Editar
                          </button>
                        </div>
                        {content}
                      </section>
                    ))}
                    {!(published && !dirty) && (
                      <section className="publish-readiness">
                        <h3>
                          {!identity || !professional
                            ? "Tu borrador está listo para guardar"
                            : "Antes de publicar"}
                        </h3>
                        {(!identity || !professional) && (
                          <>
                            <p>
                              Completa tu perfil para generar más confianza
                              cuando publiques tu plan. Puedes crear y guardar
                              ahora.
                            </p>
                            <Link
                              className="button secondary"
                              href="/provider#verification"
                            >
                              Completar perfil
                            </Link>
                          </>
                        )}
                        <p className="inline">
                          {identity && <Check size={18} aria-hidden="true" />}
                          Identidad{" "}
                          {identity ? "aprobada" : "pendiente de aprobación"}.
                        </p>
                        {provider.type === "PROFESSIONAL_GUIDE" && (
                          <p className="inline">
                            {professional && <Check size={18} aria-hidden="true" />}
                            Acreditación profesional{" "}
                            {professional
                              ? "aprobada"
                              : "pendiente de aprobación"}
                            .
                          </p>
                        )}
                        {missing.length ? (
                          <>
                            <p>Para publicar este plan:</p>
                            <ul>
                              {missing.map((m) => (
                                <li key={m}>{m}</li>
                              ))}
                            </ul>
                            <p>
                              Puedes guardar el borrador mientras completas
                              estos pasos.
                            </p>
                          </>
                        ) : (
                          <p>
                            Tu identidad y los requisitos de publicación están
                            aprobados.
                          </p>
                        )}
                      </section>
                    )}
                  </div>
                )}
              </div>
              {step === 0 && (
                <section className="wizard-cover">
                  <h3>La primera mirada a tu plan</h3>
                  <p>
                    Elige una portada horizontal. Podrás recortarla antes de
                    subirla.
                  </p>
                  {coverUploader}
                </section>
              )}
            </fieldset>
          </section>
          <aside
            ref={mapPanel}
            className={`${styles.context} ${step === 4 ? styles.mapContext : ""}`}
            aria-label={
              step === 4 ? "Mapa del recorrido" : "Vista viva del plan"
            }
          >
            {step === 4 ? (
              data.stops[0] && (
                <MeetingPointMap
                  city={data.city}
                  stops={data.stops.map((stop, i) => ({
                    ...stop,
                    key: stopKeys[i],
                  }))}
                  activeKey={activeKey}
                  suggestion={!hasLocation(data.stops[stopKeys.indexOf(activeKey)] ?? { latitude: null, longitude: null }) ? suggestedPlaces[`${data.city}:${activeKey}`] : undefined}
                  onSelect={(key) => activate(key, "pin")}
                  disabled={busy}
                  onChange={(key, point) => {
                    const i = stopKeys.indexOf(key);
                    if (i >= 0) stopChange(i, point);
                  }}
                />
              )
            ) : (
              <details open>
                <summary><ChevronDown size={18} aria-hidden="true" /> Así va tu plan</summary>
                <p className={styles.meta}>
                  Vista viva · refleja lo que estás editando
                </p>
                <PlanLivePreview
                  data={data}
                  cover={cover}
                  creator={provider.displayName}
                  showRoute={step >= 4}
                  mode={step === 5 ? "checklist" : "live"}
                  reviewed={step === 5}
                  onNext={(n) => move(n)}
                  disabled={disabled}
                />
              </details>
            )}
          </aside>
        </div>
        <div className={styles.feedback}>
          {providerTermsId && tourId && <ProviderTermsPrompt versionId={providerTermsId} onCancel={() => setProviderTermsId("")} onAccept={async (versionId) => {
            const response = await fetch(`/api/tours/${tourId}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "PUBLISHED", providerTermsVersionId: versionId, acceptProviderTerms: true }) });
            const result = await response.json();
            if (!response.ok) throw Error(result.error || "No pudimos publicar el plan.");
            setProviderTermsId(""); setPublished(true); setSavedStatus("PUBLISHED"); clearResumeStep(tourId);
            setMessage("Plan publicado. Ya está disponible para descubrirlo.");
            if (retry.current.exit) router.push("/provider#tours");
          }} />}
          {error && (
            <p
              id="builder-error"
              ref={errorBox}
              tabIndex={-1}
              role="alert"
              className="wizard-error"
            >
              {error}
              {saveFailed && (
                <button
                  className="secondary"
                  onClick={() =>
                    save(
                      retry.current.next,
                      retry.current.publish,
                      undefined,
                      retry.current.exit,
                    )
                  }
                  disabled={disabled}
                >
                  Reintentar
                </button>
              )}
            </p>
          )}
          <p role="status">
            {message && !dirty
              ? message
              : "Los cambios se guardan al continuar o al pulsar Guardar y salir."}
            {savedStatus === "PUBLISHED" && dirty
              ? " Guardar avances devuelve este plan a borrador. Podrás publicarlo desde la revisión final."
              : ""}
            {pendingPhoto
              ? " Sube o descarta la foto seleccionada antes de continuar."
              : ""}
          </p>
        </div>
      </div>
      <div className={styles.footerChrome}>
        <div className={styles.actions} data-first={step === 0}>
          {published && !dirty ? (
            <>
              <Link className="button secondary" href="/provider#tours">
                Volver a Mis planes
              </Link>
              {planHref && (
                <Action href={planHref}>
                  Ver plan <ArrowRight size={18} aria-hidden="true" />
                </Action>
              )}
            </>
          ) : (
            <>
              {step > 0 && (
                <button
                  className="secondary"
                  disabled={disabled}
                  onClick={() => move(step === 5 ? 0 : step - 1)}
                >
                  <ArrowLeft size={18} aria-hidden="true" />
                  {step === 5 ? "Volver a editar" : "Atrás"}
                </button>
              )}
              <span className={styles.actionState}>{saveState}</span>
              <button
                className="secondary"
                disabled={disabled}
                onClick={() => save(undefined, false, undefined, true)}
              >
                Guardar y salir
              </button>
              {step < 5 ? (
                <Action
                  disabled={disabled}
                  onClick={() => save(step + 1)}
                >
                  {busy ? "Guardando…" : "Continuar"}
                  <ArrowRight size={18} aria-hidden="true" />
                </Action>
              ) : (
                <>
                  <Action
                    disabled={disabled || missing.length > 0 || published}
                    onClick={() => save(undefined, true)}
                  >
                    {published ? "Plan publicado" : "Publicar plan"}
                  </Action>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
