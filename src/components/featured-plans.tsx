"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { Photo } from "./photo";

type FeaturedPlan = {
  id: string;
  name: string;
  city: string;
  host: string;
  image?: string | null;
  href: string;
};

export function startFeaturedAutoplay(count: number, advance: () => void) {
  if (count < 2) return;
  const media = window.matchMedia("(prefers-reduced-motion: reduce)");
  let timer: ReturnType<typeof setInterval> | undefined;
  function sync() {
    clearInterval(timer);
    if (!media.matches && !document.hidden) timer = setInterval(advance, 6000);
  }
  sync();
  media.addEventListener("change", sync);
  document.addEventListener("visibilitychange", sync);
  return () => {
    clearInterval(timer);
    media.removeEventListener("change", sync);
    document.removeEventListener("visibilitychange", sync);
  };
}

export function featuredSwipeDirection(dx: number, dy: number) {
  return Math.abs(dx) >= 50 && Math.abs(dx) > Math.abs(dy) * 1.25
    ? dx < 0 ? 1 : -1
    : 0;
}

export function FeaturedPlans({ plans }: { plans: FeaturedPlan[] }) {
  const isPromo = plans.length === 0;
  const slides = isPromo ? [{
    id: "create-plan-promo",
    name: "¿Conoces bien tu ciudad? Crea un plan.",
    city: "",
    host: "",
    image: "/travel/cartagena.webp",
    href: "/provider/experiences/new",
  }] : plans.slice(0, 3);
  const [active, setActive] = useState(0);
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{ id: number; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const count = slides.length;
  useEffect(() => {
    if (dragging || hovered || focused) return;
    return startFeaturedAutoplay(count, () =>
      setActive((index) => (index + 1) % count),
    );
  }, [count, dragging, hovered, focused]);
  if (!count) return null;
  const current = active % count;
  return (
    <section
      className={`featured-shell ${count < 2 ? "featured-static" : ""} ${dragging ? "is-dragging" : ""}`}
      tabIndex={count > 1 ? 0 : undefined}
      aria-description={count > 1 ? "Desliza o usa las flechas izquierda y derecha para cambiar de plan." : undefined}
      onKeyDown={(event) => {
        if (count < 2 || !["ArrowLeft", "ArrowRight"].includes(event.key)) return;
        event.preventDefault();
        event.currentTarget.focus();
        setActive((index) => (index + (event.key === "ArrowRight" ? 1 : count - 1)) % count);
      }}
      onDragStart={(event) => event.preventDefault()}
      onPointerDown={(event) => {
        if (!event.isPrimary || event.button !== 0 || count < 2) return;
        suppressClick.current = false;
        gesture.current = { id: event.pointerId, x: event.clientX, y: event.clientY };
        setDragging(true);
      }}
      onPointerMove={(event) => {
        const start = gesture.current;
        if (!start || start.id !== event.pointerId) return;
        if (featuredSwipeDirection(event.clientX - start.x, event.clientY - start.y)) {
          suppressClick.current = true;
          event.currentTarget.setPointerCapture(event.pointerId);
        }
      }}
      onPointerUp={(event) => {
        const start = gesture.current;
        if (!start || start.id !== event.pointerId) return;
        const direction = featuredSwipeDirection(event.clientX - start.x, event.clientY - start.y);
        if (direction) {
          suppressClick.current = true;
          if (event.currentTarget.contains(document.activeElement)) event.currentTarget.focus();
          setActive((index) => (index + direction + count) % count);
        }
        gesture.current = null;
        setDragging(false);
        if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      }}
      onPointerCancel={() => { gesture.current = null; setDragging(false); }}
      onLostPointerCapture={() => { gesture.current = null; setDragging(false); }}
      onPointerLeave={() => {
        if (!suppressClick.current) { gesture.current = null; setDragging(false); }
      }}
      onClickCapture={(event) => {
        if (suppressClick.current && event.detail !== 0) {
          event.preventDefault();
          event.stopPropagation();
          suppressClick.current = false;
        }
      }}
      aria-label={isPromo ? "Crea tu primer plan" : "Planes destacados"}
      aria-roledescription={count > 1 ? "carrusel" : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onFocusCapture={() => setFocused(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget))
          setFocused(false);
      }}
    >
      {slides.map((plan, index) => (
        <span
          key={plan.id}
          aria-hidden="true"
          className={`featured-ambient ${index === current ? "is-active" : ""}`}
          style={plan.image ? { backgroundImage: `url(${JSON.stringify(plan.image)})` } : undefined}
        />
      ))}
      <div className="discovery-banner featured-banner">
        <div
          className="featured-slides"
          aria-live={focused ? "polite" : "off"}
        >
          {slides.map((plan, index) => (
            <article
              key={plan.id}
              className={`featured-slide ${index === current ? "is-active" : ""}`}
              aria-roledescription={count > 1 ? "diapositiva" : undefined}
              aria-label={isPromo ? undefined : `${index + 1} de ${count}`}
              aria-hidden={index !== current}
              inert={index !== current}
            >
              <Photo
                src={plan.image}
                alt={isPromo ? "Torre del Reloj en Cartagena de Indias" : plan.name}
                sizes="(max-width: 760px) 100vw, 90vw"
                priority={index === 0}
              />
              <div className="featured-atmosphere" aria-hidden="true">
                <Photo
                  src={plan.image}
                  alt=""
                  sizes="(max-width: 760px) 100vw, 90vw"
                  priority={index === 0}
                />
              </div>
              <div className="banner-copy">
                <p className="eyebrow">HECHO POR LOCALES{!isPromo && ` · ${plan.city}`}</p>
                <h2>
                  {isPromo ? <>¿Conoces bien tu ciudad?<br />Crea un plan</> : plan.name.replace(/\.+$/, "")}
                  <span className="featured-title-dot">.</span>
                </h2>
                <p>{isPromo ? "Define las paradas, el precio y el tamaño del grupo." : `Un recorrido con ${plan.host}.`}</p>
                <Link className="button secondary" href={plan.href}>
                  {isPromo ? "Crear mi primer plan" : "Conoce este plan"} <ArrowUpRight size={18} />
                </Link>
              </div>
            </article>
          ))}
        </div>

      </div>
    </section>
  );
}
