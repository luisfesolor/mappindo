"use client";
import { useEffect, useRef, useState } from "react";
import { Map, Marker, NavigationControl, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { cityContext } from "@/modules/maps/city-context";
import { hasLocation, type Location } from "@/modules/maps/types";
import { observeMapLoad, type MapLoadState } from "@/modules/maps/load-state";
import styles from "./plan-studio.module.css";
type Stop = Location & { key: string; name: string };
type Props = {
  city: string;
  stops: Stop[];
  activeKey: string;
  suggestion?: Location;
  disabled: boolean;
  onSelect: (key: string) => void;
  onChange: (key: string, value: Location) => void;
};
const styleUrl = process.env.NEXT_PUBLIC_MAP_STYLE_URL?.trim();
export default function MeetingPointMap(props: Props) {
  const container = useRef<HTMLDivElement>(null);
  const map = useRef<Map | null>(null);
  const pins = useRef(new globalThis.Map<string, Marker>());
  const latest = useRef(props);
  const previousPoint = useRef("");
  const dragged = useRef(false);
  const previousActive = useRef<string | null>(null);
  const [loadState, setLoadState] = useState<MapLoadState>(
    styleUrl ? "loading" : "fatal",
  );
  useEffect(() => {
    latest.current = props;
  }, [props]);
  function overview() {
    const instance = map.current;
    const points = latest.current.stops.filter(hasLocation);
    if (!instance || !points.length) return;
    const xs = points.map((p) => p.longitude!),
      ys = points.map((p) => p.latitude!);
    instance.fitBounds(
      [
        [Math.min(...xs), Math.min(...ys)],
        [Math.max(...xs), Math.max(...ys)],
      ],
      {
        padding: 56,
        maxZoom: 15,
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 300,
      },
    );
  }
  useEffect(() => {
    if (!container.current || !styleUrl) return;
    let instance: Map | undefined, observer: ResizeObserver | undefined;
    let stopObserving: (() => void) | undefined;
    let mounted = true;
    const cleanup = () => {
      stopObserving?.();
      observer?.disconnect();
      pins.current.forEach((pin) => pin.remove());
      pins.current.clear();
      instance?.remove();
      instance = undefined;
      map.current = null;
    };
    try {
      setWorkerUrl("/api/maps/worker/maplibre-gl-worker.mjs");
      const initial = latest.current;
      instance = new Map({
        container: container.current,
        style: styleUrl,
        center: cityContext(initial.city)?.center ?? [-73.5, 4.5],
        zoom: 12,
        attributionControl: { compact: false },
      });
      map.current = instance;
      instance.addControl(new NavigationControl(), "top-right");
      stopObserving = observeMapLoad(instance, (state) => {
        if (mounted) setLoadState(state);
      });
      instance.on("click", (e) => {
        if (
          latest.current.disabled ||
          (e.originalEvent.target as Element)?.closest("[data-stop-pin]")
        )
          return;
        const key = latest.current.activeKey;
        if (!latest.current.stops.some((s) => s.key === key)) return;
        const point = {
          latitude: e.lngLat.lat,
          longitude: e.lngLat.wrap().lng,
        };
        if (hasLocation(point)) latest.current.onChange(key, point);
      });
      observer = new ResizeObserver(() => instance?.resize());
      observer.observe(container.current);
      // Initial overview only; dragging and field edits never trigger fitBounds.
      overview();
    } catch {
      cleanup();
      queueMicrotask(() => {
        if (mounted) setLoadState("fatal");
      });
    }
    return () => {
      mounted = false;
      cleanup();
    };
  }, []);
  useEffect(() => {
    const context = cityContext(props.city);
    if (context && !latest.current.stops.some(hasLocation))
      map.current?.jumpTo({ center: context.center, zoom: 12 });
  }, [props.city]);
  useEffect(() => {
    const instance = map.current;
    if (!instance) return;
    const valid = props.stops.filter(hasLocation);
    const keys = new Set(valid.map((s) => s.key));
    pins.current.forEach((pin, key) => {
      if (!keys.has(key)) {
        pin.remove();
        pins.current.delete(key);
      }
    });
    props.stops.forEach((stop, i) => {
      if (!hasLocation(stop)) return;
      let pin = pins.current.get(stop.key);
      if (!pin) {
        const element = document.createElement("button");
        element.type = "button";
        element.dataset.stopPin = "true";
        element.className = styles.stopPin;
        element.addEventListener("click", (e) => {
          e.stopPropagation();
          if (!latest.current.disabled) latest.current.onSelect(stop.key);
        });
        pin = new Marker({ element, anchor: "center" });
        const marker = pin;
        marker.on("dragend", () => {
          if (latest.current.disabled || latest.current.activeKey !== stop.key)
            return;
          const p = marker.getLngLat().wrap();
          const point = { longitude: p.lng, latitude: p.lat };
          if (hasLocation(point)) {
            dragged.current = true;
            latest.current.onChange(stop.key, point);
          }
        });
        pins.current.set(stop.key, pin);
      }
      const active = stop.key === props.activeKey;
      const element = pin.getElement() as HTMLButtonElement;
      element.textContent = String(i + 1);
      element.setAttribute(
        "aria-label",
        `${i === 0 ? "Punto de encuentro" : `Parada ${i + 1}`}: ${stop.name || "Sin nombre"}`,
      );
      element.setAttribute("aria-pressed", String(active));
      element.dataset.active = String(active);
      element.dataset.meeting = String(i === 0);
      element.disabled = props.disabled;
      pin
        .setDraggable(active && !props.disabled)
        .setLngLat([stop.longitude!, stop.latitude!])
        .addTo(instance);
    });
    const active = props.stops.find((s) => s.key === props.activeKey);
    const pointKey = active
      ? `${active.key}:${active.latitude}:${active.longitude}`
      : "";
    const changed =
      previousActive.current !== props.activeKey ||
      previousPoint.current !== pointKey;
    if (
      changed &&
      previousActive.current !== null &&
      !dragged.current &&
      active &&
      hasLocation(active)
    ) {
      instance.easeTo({
        center: [active.longitude!, active.latitude!],
        zoom: Math.max(14, instance.getZoom()),
        duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? 0
          : 280,
      });
    }
    previousActive.current = props.activeKey;
    previousPoint.current = pointKey;
    dragged.current = false;
  }, [props.stops, props.activeKey, props.disabled, props.city]);
  const index = props.stops.findIndex((s) => s.key === props.activeKey);
  const active = props.stops[index];
  useEffect(() => {
    if (!props.suggestion || !hasLocation(props.suggestion)) return;
    map.current?.easeTo({
      center: [props.suggestion.longitude, props.suggestion.latitude],
      zoom: 16,
      duration: window.matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 0
        : 280,
    });
  }, [props.suggestion]);
  return (
    <div className={styles.meetingMap}>
      <h3>Tu recorrido en el mapa</h3>
      <p role="status">
        <strong>
          Editando: {index === 0 ? "Punto de encuentro" : `Parada ${index + 1}`}
        </strong>
        {active?.name ? ` · ${active.name}` : ""}
      </p>
      <p>
        Selecciona un pin para editar esa parada. Haz clic en el mapa o arrastra
        el pin activo para ubicarla.
      </p>
      {props.suggestion && (
        <p role="status">
          Encontramos una ubicación aproximada. La dirección escrita se
          conserva; pulsa el punto correcto del mapa para confirmar el pin.
        </p>
      )}
      {loadState === "loading" && <p role="status">Cargando mapa…</p>}
      {loadState === "fatal" && (
        <p role="status">
          No pudimos cargar el mapa. Puedes seguir usando la búsqueda, escribir
          la referencia y guardar el borrador.
        </p>
      )}
      <div
        ref={container}
        className={styles.mapCanvas}
        aria-label="Mapa para ubicar las paradas"
        aria-busy={loadState === "loading"}
        hidden={!styleUrl}
      />
      <div className={styles.mapFooter}>
        <span>
          {props.stops.filter(hasLocation).length} de {props.stops.length}{" "}
          ubicadas
        </span>
        <button
          type="button"
          className="secondary"
          disabled={!props.stops.some(hasLocation)}
          onClick={overview}
        >
          Ver todas
        </button>
      </div>
    </div>
  );
}
