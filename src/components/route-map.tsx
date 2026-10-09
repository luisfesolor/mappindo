"use client";
import { useEffect, useRef, useState } from "react";
import type { Map as MapInstance, GeoJSONSource } from "maplibre-gl";
import type { WalkingRoute } from "@/modules/maps/route-data";
import styles from "./public-route.module.css";
import type { StopInput } from "@/modules/tours/schema";
import { observeMapLoad } from "@/modules/maps/load-state";
import { hasLocation } from "@/modules/maps/types";
import "maplibre-gl/dist/maplibre-gl.css";
export function RouteMap({
  stops,
  onSelect,
  publicMode = false,
  route = null,
  activeStop = -1,
  onActiveStop,
}: {
  stops: StopInput[];
  publicMode?: boolean;
  route?: WalkingRoute | null;
  activeStop?: number;
  onActiveStop?: (index: number) => void;
  onSelect?: (latitude: number, longitude: number) => void;
}) {
  const liveMap = useRef<MapInstance | null>(null);
  const routeRef = useRef(route);
  const activeRef = useRef(activeStop);
  const selectStop = useRef(onActiveStop);
  const markers = useRef<HTMLElement[]>([]);
  useEffect(() => {
    selectStop.current = onActiveStop;
  }, [onActiveStop]);
  useEffect(() => {
    routeRef.current = route;
    const map = liveMap.current;
    if (!publicMode || !map?.getSource("route")) return;
    const coordinates = stops
      .filter(hasLocation)
      .map((s) => [s.longitude, s.latitude]);
    (map.getSource("route") as GeoJSONSource).setData({
      type: "Feature",
      properties: {},
      geometry: route?.geometry ?? { type: "LineString", coordinates },
    });
    map.setPaintProperty("route", "line-dasharray", route ? [1, 0] : [2, 2]);
    map.setPaintProperty("route-casing", "line-opacity", route ? 1 : 0);
  }, [route, publicMode, stops]);
  useEffect(() => {
    activeRef.current = activeStop;
    markers.current.forEach((el) => {
      const selected = Number(el.dataset.index) === activeStop;
      el.dataset.active = String(selected);
      el.setAttribute("aria-pressed", String(selected));
    });
    const stop = stops[activeStop];
    if (publicMode && stop && hasLocation(stop))
      liveMap.current?.easeTo({
        center: [stop.longitude, stop.latitude],
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 350,
      });
  }, [activeStop, publicMode, stops]);
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onSelect);
  useEffect(() => {
    callback.current = onSelect;
  }, [onSelect]);
  const [ready, setReady] = useState(false);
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
      .then(({ Map, Marker, NavigationControl, setWorkerUrl }) => {
        if (cancelled || !container.current) return;
        const palette = getComputedStyle(container.current);
        const routeColor = palette.getPropertyValue("--brand-cyan").trim();
        const routeCasing = palette.getPropertyValue("--brand-ink").trim();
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
          ...(publicMode
            ? {
                dragRotate: false,
                pitchWithRotate: false,
                cooperativeGestures: true,
              }
            : {}),
        });
        liveMap.current = map;
        if (publicMode) {
          map.addControl(
            new NavigationControl({ showCompass: false }),
            "top-right",
          );
          map.touchZoomRotate.disableRotation();
          map.scrollZoom.disable();
        }
        const stopObserving = observeMapLoad(map, (state) => {
          setReady(state === "ready");
          setError(
            state === "fatal"
              ? "No pudimos cargar el mapa. Consulta las paradas y el punto de encuentro en el recorrido de abajo."
              : "",
          );
        });
        cleanup = () => {
          stopObserving();
          liveMap.current = null;
          markers.current = [];
          map.remove();
        };
        map.on("click", (e) => callback.current?.(e.lngLat.lat, e.lngLat.lng));
        map.on("load", () => {
          points.forEach((s) => {
            const label = document.createElement(
              publicMode ? "button" : "span",
            );
            label.className = publicMode ? styles.pin : "map-marker";
            if (publicMode) {
              label.setAttribute("type", "button");
              label.dataset.index = String(s.number - 1);
              label.dataset.meeting = String(s.number === 1);
              label.dataset.active = String(activeRef.current === s.number - 1);
              label.setAttribute(
                "aria-pressed",
                String(activeRef.current === s.number - 1),
              );
              label.addEventListener("click", (event) => {
                event.stopPropagation();
                selectStop.current?.(s.number - 1);
              });
              markers.current.push(label);
            }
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
                geometry: (publicMode && routeRef.current?.geometry) || {
                  type: "LineString",
                  coordinates: points.map((s) => [s.longitude, s.latitude]),
                },
              },
            });
            if (publicMode)
              map.addLayer({
                id: "route-casing",
                type: "line",
                source: "route",
                layout: { "line-cap": "round", "line-join": "round" },
                paint: {
                  "line-color": routeCasing,
                  "line-width": 8,
                  "line-opacity": routeRef.current ? 1 : 0,
                },
              });
            map.addLayer({
              id: "route",
              type: "line",
              source: "route",
              layout: { "line-cap": "round", "line-join": "round" },
              paint: {
                "line-color": routeColor,
                "line-width": publicMode ? 5 : 3,
                "line-dasharray":
                  publicMode && routeRef.current ? [1, 0] : [2, 2],
              },
            });
            const xs = points.map((s) => s.longitude),
              ys = points.map((s) => s.latitude);
            map.fitBounds(
              [
                [Math.min(...xs), Math.min(...ys)],
                [Math.max(...xs), Math.max(...ys)],
              ],
              {
                padding: publicMode
                  ? { top: 40, bottom: 80, left: 40, right: 40 }
                  : 48,
                maxZoom: 15,
                duration: 0,
              },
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
  }, [stops, visible, located, publicMode]);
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
        className={publicMode ? `map ${styles.map}` : "map"}
        ref={container}
        role="region"
        aria-label="Mapa del recorrido"
      ></div>
      <small role="status">
        {error ||
          (publicMode
            ? !ready
              ? "Cargando mapa…"
              : ""
            : "La línea une las paradas; no representa una ruta peatonal calculada.")}
      </small>
    </div>
  );
}
