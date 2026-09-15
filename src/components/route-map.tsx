"use client";
import { useEffect, useRef, useState } from "react";
import type { StopInput } from "@/modules/tours/schema";
import { observeMapLoad } from "@/modules/maps/load-state";
import { hasLocation } from "@/modules/maps/types";
import "maplibre-gl/dist/maplibre-gl.css";
export function RouteMap({
  stops,
  onSelect,
}: {
  stops: StopInput[];
  onSelect?: (latitude: number, longitude: number) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onSelect);
  useEffect(() => {
    callback.current = onSelect;
  }, [onSelect]);
  const [error, setError] = useState("");
  const [visible, setVisible] = useState(false);
  const located = stops.some(hasLocation);
  useEffect(() => {
    if (!container.current) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "200px" },
    );
    observer.observe(container.current);
    return () => observer.disconnect();
  }, [located]);
  useEffect(() => {
    const style = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
    if (!style || !container.current || !visible || !located) return;
    let cancelled = false;
    let cleanup = () => {};
    void import("maplibre-gl")
      .then(({ Map, Marker, setWorkerUrl }) => {
        if (cancelled || !container.current) return;
        const points = stops
          .map((stop, index) => ({ ...stop, number: index + 1 }))
          .filter(
            (
              s,
            ): s is StopInput & {
              latitude: number;
              longitude: number;
              number: number;
            } => hasLocation(s),
          );
        setWorkerUrl("/api/maps/worker/maplibre-gl-worker.mjs");
        const map = new Map({
          container: container.current,
          style,
          center: points[0]
            ? [points[0].longitude, points[0].latitude]
            : [-74.0721, 4.711],
          zoom: 12,
        });
        const stopObserving = observeMapLoad(map, (state) => {
          setError(
            state === "fatal"
              ? "No pudimos cargar el mapa. Consulta las paradas y el punto de encuentro en el recorrido de abajo."
              : "",
          );
        });
        cleanup = () => {
          stopObserving();
          map.remove();
        };
        map.on("click", (e) => callback.current?.(e.lngLat.lat, e.lngLat.lng));
        map.on("load", () => {
          points.forEach((s) => {
            const label = document.createElement("span");
            label.className = "map-marker";
            label.textContent = String(s.number);
            label.setAttribute(
              "aria-label",
              `${s.number === 1 ? "Punto de encuentro" : `Parada ${s.number}`}: ${s.name}`,
            );
            new Marker({ element: label })
              .setLngLat([s.longitude, s.latitude])
              .addTo(map);
          });
          if (points.length > 1) {
            map.addSource("route", {
              type: "geojson",
              data: {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "LineString",
                  coordinates: points.map((s) => [s.longitude, s.latitude]),
                },
              },
            });
            map.addLayer({
              id: "route",
              type: "line",
              source: "route",
              paint: {
                "line-color": "#007C79",
                "line-width": 3,
                "line-dasharray": [2, 2],
              },
            });
            const xs = points.map((s) => s.longitude),
              ys = points.map((s) => s.latitude);
            map.fitBounds(
              [
                [Math.min(...xs), Math.min(...ys)],
                [Math.max(...xs), Math.max(...ys)],
              ],
              { padding: 48, maxZoom: 15, duration: 0 },
            );
          }
        });
      })
      .catch(() =>
        setError("No pudimos cargar el mapa. Consulta el recorrido de abajo."),
      );
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [stops, visible, located]);
  if (!located || !process.env.NEXT_PUBLIC_MAP_STYLE_URL)
    return (
      <p>
        Consulta las paradas y el punto de encuentro en el recorrido de abajo.
        El mapa no está disponible para este plan.
      </p>
    );
  return (
    <div>
      <div
        className="map"
        ref={container}
        aria-label="Mapa del recorrido"
      ></div>
      <small>
        {error ||
          "La línea une las paradas; no representa una ruta peatonal calculada."}
      </small>
    </div>
  );
}
