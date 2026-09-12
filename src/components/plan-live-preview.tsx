"use client";
import { Photo } from "./photo";
import { Languages } from "./languages";
import { Clock3, MapPin, Users, Check, Circle } from "lucide-react";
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
}: {
  data: TourDraft;
  cover: string;
  creator?: string;
  showRoute?: boolean;
  mode?: "live" | "traveler" | "checklist";
}) {
  const ready = planSteps.slice(0, 5).map((_, i) => !validatePlanStep(data, i));
  return (
    <div className={styles.preview}>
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
        {mode !== "traveler" && (
          <>
            <p className={styles.meta}>
              {ready.filter(Boolean).length} de 5 bloques completos ·{" "}
              {cover ? "Con portada" : "Portada pendiente"}
            </p>
            <ul className={styles.checklist}>
              {ready.map((ok, i) => (
                <li key={i}>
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
