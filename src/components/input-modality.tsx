"use client";
import { useEffect } from "react";

export function InputModality() {
  useEffect(() => {
    const root = document.documentElement;
    const pointer = () => {
      root.dataset.inputModality = "pointer";
    };
    const keyboard = (event: KeyboardEvent) => {
      if (event.key === "Tab" || event.key === "Enter" || event.key === " ")
        root.dataset.inputModality = "keyboard";
    };
    window.addEventListener("pointerdown", pointer, true);
    window.addEventListener("touchstart", pointer, true);
    window.addEventListener("keydown", keyboard, true);
    return () => {
      window.removeEventListener("pointerdown", pointer, true);
      window.removeEventListener("touchstart", pointer, true);
      window.removeEventListener("keydown", keyboard, true);
      delete root.dataset.inputModality;
    };
  }, []);
  return null;
}
