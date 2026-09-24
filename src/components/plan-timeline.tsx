"use client";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  routeDistance,
  routeDuration,
  type WalkingRoute,
} from "@/modules/maps/route-data";
import styles from "./public-route.module.css";
import { ArrowDown, Clock } from "lucide-react";
type Stop = {
  id: string;
  name: string;
  description: string;
  durationMinutes: number;
  address: string;
};
export function PlanTimeline({
  stops,
  activeStop,
  onActiveStop,
  segments,
}: {
  stops: Stop[];
  activeStop?: number;
  onActiveStop?: (index: number) => void;
  segments?: WalkingRoute["segments"];
}) {
  const root = useRef<HTMLOListElement>(null);
  const [entered, setEntered] = useState(false);
  useEffect(() => {
    if (!root.current || !("IntersectionObserver" in window)) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setEntered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.05 },
    );
    observer.observe(root.current);
    return () => observer.disconnect();
  }, []);
  return (
    <ol
      ref={root}
      className={`stop-timeline ${onActiveStop ? styles.timeline : ""}`}
      data-entered={entered}
    >
      {stops.map((stop, i) => (
        <li
          key={stop.id}
          tabIndex={0}
          data-active={activeStop === i}
          aria-current={activeStop === i ? "step" : undefined}
          onFocus={() => onActiveStop?.(i)}
          onClick={() => onActiveStop?.(i)}
          onKeyDown={(event) => {
            if (onActiveStop && (event.key === "Enter" || event.key === " ")) {
              event.preventDefault();
              onActiveStop(i);
            }
          }}
          className={i === 0 ? "stop-meeting" : undefined}
          style={
            { "--stop-delay": `${Math.min(i * 90, 450)}ms` } as CSSProperties
          }
        >
          <span className="stop-node" aria-hidden="true">
            {i + 1}
          </span>
          <div>
            {i === 0 && (
              <span className="meeting-label">Punto de encuentro</span>
            )}
            <h3>{stop.name}</h3>
            {stop.description && <p>{stop.description}</p>}
            {stop.address && <p className="stop-address">{stop.address}</p>}
            <small>
              <Clock size={13} />
              {stop.durationMinutes} min
            </small>
            {segments?.[i] && (
              <span className={styles.segment}>
                <ArrowDown size={14} aria-hidden="true" /> {routeDuration(segments[i].duration)} ·{" "}
                {routeDistance(segments[i].distance)} hasta la siguiente parada
              </span>
            )}
          </div>
        </li>
      ))}
    </ol>
  );
}
