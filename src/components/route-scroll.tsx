"use client";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/** New pages begin at their top; fragments and browser history keep native scroll. */
export function RouteScroll() {
  const pathname = usePathname();
  const previous = useRef(pathname);
  const historyNavigation = useRef(false);

  useEffect(() => {
    const fromHistory = () => { historyNavigation.current = true; };
    const fromInteraction = () => { historyNavigation.current = false; };
    window.addEventListener("popstate", fromHistory);
    window.addEventListener("pointerdown", fromInteraction, true);
    window.addEventListener("keydown", fromInteraction, true);
    return () => {
      window.removeEventListener("popstate", fromHistory);
      window.removeEventListener("pointerdown", fromInteraction, true);
      window.removeEventListener("keydown", fromInteraction, true);
    };
  }, []);

  useEffect(() => {
    if (previous.current === pathname) return;
    previous.current = pathname;
    if (historyNavigation.current || window.location.hash) {
      historyNavigation.current = false;
      return;
    }
    const frame = requestAnimationFrame(() => window.scrollTo({ top: 0, behavior: "instant" }));
    return () => cancelAnimationFrame(frame);
  }, [pathname]);
  return null;
}
