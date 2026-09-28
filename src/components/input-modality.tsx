"use client";
import { useEffect } from "react";
import { keyboardNavigationKey } from "@/lib/input-modality";

export function InputModality() {
  useEffect(() => {
    const root = document.documentElement;
    const pointer = () => {
      root.dataset.inputModality = "pointer";
    };
    const keyboard = (event: KeyboardEvent) => {
      if (keyboardNavigationKey(event.key))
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
