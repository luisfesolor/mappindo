"use client";
import { useEffect, useState } from "react";
const cities = ["Bogotá", "Cartagena", "Medellín", "Santa Marta", "Cali"];
export function RotatingCity() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    function sync() {
      clearInterval(timer);
      if (media.matches) setIndex(0);
      else
        timer = setInterval(
          () => setIndex((i) => (i + 1) % cities.length),
          5500,
        );
    }
    sync();
    media.addEventListener("change", sync);
    return () => {
      clearInterval(timer);
      media.removeEventListener("change", sync);
    };
  }, []);
  return (
    <span className="rotating-city">
      <span className="sr-only">Colombia</span>
      <span key={index} aria-hidden="true">
        {cities[index]}
      </span>
    </span>
  );
}
