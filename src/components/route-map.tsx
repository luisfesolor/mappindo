"use client";
import { useEffect, useRef, useState } from "react";
import type { StopInput } from "@/modules/tours/schema";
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
  useEffect(() => {
    const style = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
    if (!style || !container.current) return;
    let cancelled = false;
    let cleanup = () => {};
    void import("maplibre-gl")
      .then(({ Map, Marker, setWorkerUrl }) => {
        if (cancelled || !container.current) return;
        const points = stops.filter(
          (s): s is StopInput & { latitude: number; longitude: number } =>
            hasLocation(s),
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
        cleanup = () => map.remove();
        map.on("error", () =>
          setError(
            "El mapa no está disponible. Puedes consultar o introducir las coordenadas.",
          ),
        );
        map.on("click", (e) => callback.current?.(e.lngLat.lat, e.lngLat.lng));
        map.on("load", () => {
          points.forEach((s, i) => {
            const label = document.createElement("span");
            label.className = "map-marker";
            label.textContent = String(i + 1);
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
              { padding: 48, maxZoom: 15 },
            );
          }
        });
      })
      .catch(() => setError("No pudimos cargar el mapa."));
    return () => {
      cancelled = true;
      cleanup();
    };
  }, [stops]);
  return (
    <div>
      <div className="map" ref={container} aria-label="Mapa del recorrido">
        {!process.env.NEXT_PUBLIC_MAP_STYLE_URL && (
          <p>
            La vista de mapa estará disponible al configurar el servicio
            cartográfico. Las paradas se guardan con sus coordenadas.
          </p>
        )}
      </div>
      <small>
        {error ||
          "La línea une las paradas; no representa una ruta peatonal calculada."}
      </small>
    </div>
  );
}
