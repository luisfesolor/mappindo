"use client";
import { Action } from "./action";
import { Photo } from "./photo";
import { Languages } from "./languages";
import { Clock3, MapPin, Users, Check, Circle, ArrowRight } from "lucide-react";
import { categoryLabels } from "@/modules/tours/categories";
import { approximateDuration } from "@/modules/tours/format";
import { planSteps, validatePlanStep } from "@/modules/tours/wizard";
import type { TourDraft } from "@/modules/tours/schema";
import styles from "./plan-studio.module.css";
export function PlanLivePreview({
  data,
  cover,
  creator,
  showRoute = false,
  mode = "live",
  reviewed = false,
  onNext,
  disabled = false,
}: {
  data: TourDraft;
  cover: string;
  creator?: string;
  showRoute?: boolean;
  mode?: "live" | "traveler" | "checklist";
  reviewed?: boolean;
  onNext?: (step: number) => void;
  disabled?: boolean;
}) {
  const ready = planSteps.map((_, i) =>
    i === 5
      ? reviewed && !validatePlanStep(data, 5) && !!cover
      : !validatePlanStep(data, i),
  );
  const next = ready.findIndex((ok) => !ok);
  return (
    <div className={styles.preview}>
      <div className={mode === "traveler" ? undefined : styles.previewProgress}>
        {mode !== "traveler" && (
          <>
            <p className={styles.meta}>
              {ready.filter(Boolean).length} de 6 pasos listos ·{" "}
              {cover ? "Con portada" : "Portada pendiente"}
            </p>
            <div
              className={styles.progressTrack}
              role="progressbar"
              aria-label="Pasos completos"
              aria-valuemin={0}
              aria-valuemax={6}
              aria-valuenow={ready.filter(Boolean).length}
            >
              <span
                style={{
                  width: `${(ready.filter(Boolean).length / 6) * 100}%`,
                }}
              />
            </div>
            <ul className={styles.checklist}>
              {ready.map((ok, i) => (
                <li key={i} data-complete={ok}>
                  {ok ? (
                    <Check size={15} aria-hidden="true" />
                  ) : (
                    <Circle size={15} aria-hidden="true" />
                  )}
                  <span>
                    {planSteps[i]} · {ok ? "completo" : "pendiente"}
                  </span>
                </li>
              ))}
            </ul>
            {next >= 0 && onNext && (
              <Action
                type="button"
                className={`${styles.nextAction}`}
                disabled={disabled}
                onClick={() => onNext(next)}
              >
                Siguiente: {planSteps[next]}{" "}
                <ArrowRight size={18} aria-hidden="true" />
              </Action>
            )}
          </>
        )}
      </div>
      {mode !== "checklist" && (
        <Photo
          src={cover}
          alt={data.name ? `Portada de ${data.name}` : "Portada del plan"}
          sizes="(max-width: 1000px) 90vw, 380px"
        />
      )}
      <div className={styles.previewBody}>
        {mode !== "checklist" && (
          <>
            <p className={styles.meta}>
              <MapPin size={15} />
              {[data.city, data.area].filter(Boolean).join(" · ") ||
                "Ciudad por definir"}
            </p>
            <h3>{data.name.trim() || "Tu próximo gran plan"}</h3>
            <p className={styles.meta}>{categoryLabels[data.categoryId]}</p>
            {creator && <p>Con {creator}</p>}
            <Languages codes={data.languages} />
            <div className={styles.previewFacts}>
              <span>
                <Clock3 size={16} />
                {approximateDuration(data.durationMinutes)}
              </span>
              <span>
                <Users size={16} />
                {data.minGuests}–{data.maxGuests} viajeros
              </span>
            </div>
            <p className={styles.previewPrice}>
              {data.priceCop > 0 ? (
                <>
                  <strong>${data.priceCop.toLocaleString("es-CO")} COP</strong>{" "}
                  / persona
                </>
              ) : (
                "Precio por definir"
              )}
            </p>
          </>
        )}
        {showRoute && (
          <div className={styles.routePreview}>
            <h4>
              Tu recorrido · {data.stops.length}{" "}
              {data.stops.length === 1 ? "parada" : "paradas"}
            </h4>
            <ol>
              {data.stops.map((stop, i) => (
                <li key={i}>
                  {stop.name.trim() || `Parada ${i + 1} por completar`}
                </li>
              ))}
            </ol>
          </div>
        )}
      </div>
    </div>
  );
}
