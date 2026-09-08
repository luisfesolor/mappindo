"use client";
import { useEffect, useRef, useState } from "react";
import type { StopInput } from "@/modules/tours/schema";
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
      .then(({ Map, Marker }) => {
        if (cancelled || !container.current) return;
        const map = new Map({
          container: container.current,
          style,
          center: stops[0]
            ? [stops[0].longitude, stops[0].latitude]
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
          stops.forEach((s, i) => {
            const label = document.createElement("span");
            label.className = "map-marker";
            label.textContent = String(i + 1);
            new Marker({ element: label })
              .setLngLat([s.longitude, s.latitude])
              .addTo(map);
          });
          if (stops.length > 1) {
            map.addSource("route", {
              type: "geojson",
              data: {
                type: "Feature",
                properties: {},
                geometry: {
                  type: "LineString",
                  coordinates: stops.map((s) => [s.longitude, s.latitude]),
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
            const xs = stops.map((s) => s.longitude),
              ys = stops.map((s) => s.latitude);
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
