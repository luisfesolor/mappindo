"use client";
import { useEffect, useRef, useState, type ReactNode } from "react";
export function StickySiteHeader({ children, variant = "public" }: { children: ReactNode; variant?: "public" | "creator" }) {
  const [scrolled, setScrolled] = useState(false);
  const header = useRef<HTMLElement>(null);
  useEffect(() => {
    const update = () => {
      setScrolled(window.scrollY > 32);
      const rect = header.current?.getBoundingClientRect();
      if (rect)
        document.documentElement.style.setProperty(
          "--site-header-height",
          `${Math.ceil(rect.bottom)}px`,
        );
    };
    const observer = new ResizeObserver(update);
    if (header.current) observer.observe(header.current);
    update();
    window.addEventListener("scroll", update, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener("scroll", update);
      document.documentElement.style.removeProperty("--site-header-height");
    };
  }, []);
  return (
    <header ref={header} className="site-header" data-variant={variant} data-scrolled={scrolled}>
      {children}
    </header>
  );
}
