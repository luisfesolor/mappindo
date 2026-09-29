"use client";
import { useEffect, useRef, type ReactNode } from "react";
export function scrollCategoryWheel(element: HTMLElement, event: WheelEvent) {
  // Preserve native horizontal trackpad gestures and browser zoom.
  if (event.ctrlKey || event.shiftKey || event.deltaX || !event.deltaY) return;
  const max = element.scrollWidth - element.clientWidth;
  if (max <= 0) return;
  const unit =
    event.deltaMode === 1
      ? 16
      : event.deltaMode === 2
        ? element.clientWidth
        : 1;
  const next = Math.max(
    0,
    Math.min(max, element.scrollLeft + event.deltaY * unit),
  );
  if (Math.abs(next - element.scrollLeft) < 1) return;
  event.preventDefault();
  element.scrollTo({ left: next, behavior: "instant" });
}
export function CategoryStrip({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const wheel = (event: WheelEvent) => scrollCategoryWheel(element, event);
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);
  return (
    <nav
      ref={ref}
      className="category-chips"
      aria-label="Categorías"
      tabIndex={0}
      onFocusCapture={(event) => {
        const target = event.target;
        if (target instanceof HTMLAnchorElement && target.matches(":focus-visible")) {
          target.scrollIntoView({ block: "nearest", inline: "nearest", behavior: "instant" });
        }
      }}
    >
      {children}
    </nav>
  );
}
