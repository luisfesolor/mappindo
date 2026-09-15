"use client";
import { useEffect, useRef, useState } from "react";
import type { StopInput } from "@/modules/tours/schema";
import { hasLocation } from "@/modules/maps/types";
import { publicWalkingRoute } from "@/modules/maps/client-route";
import {
  routeDistance,
  routeDuration,
  ROUTE_UNAVAILABLE,
  type WalkingRoute,
} from "@/modules/maps/route-data";
import { RouteMap } from "./route-map";
import { PlanTimeline } from "./plan-timeline";
import styles from "./public-route.module.css";
export function PublicRoute({
  stops,
}: {
  stops: (StopInput & { id: string })[];
}) {
  const root = useRef<HTMLDivElement>(null);
  const [activeStop, setActiveStop] = useState(-1);
  const [result, setResult] = useState<{
    key: string;
    route: WalkingRoute | null;
  } | null>(null);
  const complete =
    stops.length >= 2 && stops.length <= 50 && stops.every(hasLocation);
  const key = complete
    ? JSON.stringify(stops.map((s) => [s.longitude, s.latitude]))
    : "";
  useEffect(() => {
    if (!key || !root.current) return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        observer.disconnect();
        void publicWalkingRoute(JSON.parse(key)).then((route) => {
          if (!cancelled) setResult({ key, route });
        });
      },
      { rootMargin: "200px" },
    );
    observer.observe(root.current);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [key]);
  const resolved = result?.key === key;
  const route = resolved ? result.route : null;
  return (
    <div ref={root} className={styles.block}>
      <div className={styles.summary} aria-live="polite">
        <strong>
          {stops.length} {stops.length === 1 ? "parada" : "paradas"}
        </strong>
        {route ? (
          <>
            <span>{routeDistance(route.distance)} de recorrido</span>
            <span>
              ≈ {routeDuration(route.duration)} · Tiempo caminando entre paradas
            </span>
          </>
        ) : (
          <span>
            {key && !resolved ? "Calculando ruta peatonal…" : ROUTE_UNAVAILABLE}
          </span>
        )}
      </div>
      <RouteMap
        stops={stops}
        publicMode
        route={route}
        activeStop={activeStop}
        onActiveStop={setActiveStop}
      />
      <PlanTimeline
        stops={stops}
        activeStop={activeStop}
        onActiveStop={setActiveStop}
        segments={route?.segments}
      />
    </div>
  );
}
