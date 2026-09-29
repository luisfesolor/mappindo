"use client";

import { useEffect, type ReactNode } from "react";
import { usePathname } from "next/navigation";

/** One observer coordinates decorative motion, including the single visible primary CTA. */
export function DecorativeMotion({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  useEffect(() => {
    let disposed = false;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const visible = new Set<Element>();
    const elements = Array.from(document.querySelectorAll("[data-motion]"));
    const update = () => {
      if (disposed) return;
      const enabled = !reduced.matches && !document.hidden;
      const cta = elements.find(el => el.getAttribute("data-motion") === "create-plan" && visible.has(el));
      for (const el of elements)
        el.setAttribute("data-motion-active", String(enabled && visible.has(el) && (el.getAttribute("data-motion") === "footer" || el === cta)));
    };
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (entry.isIntersecting && entry.intersectionRatio >= .5) visible.add(entry.target);
        else visible.delete(entry.target);
      }
      update();
    }, { threshold: [0, .5] });
    elements.forEach(el => observer.observe(el));
    document.addEventListener("visibilitychange", update);
    reduced.addEventListener("change", update);
    update();
    return () => {
      disposed = true;
      observer.disconnect();
      document.removeEventListener("visibilitychange", update);
      reduced.removeEventListener("change", update);
      elements.forEach(el => el.setAttribute("data-motion-active", "false"));
    };
  }, [pathname]);
  return children;
}
