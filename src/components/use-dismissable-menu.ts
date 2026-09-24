"use client";
import { useEffect, type RefObject } from "react";

// Native details keep keyboard activation; dismissal also works without touch focus.
export function bindDismissableMenu(
  menu: HTMLDetailsElement,
  root: Document = document,
) {
  const close = (restore = false) => {
    menu.open = false;
    if (restore) menu.querySelector("summary")?.focus({ preventScroll: true });
  };
  const outside = (event: Event) => {
    if (menu.open && !menu.contains(event.target as Node)) close();
  };
  const key = (event: KeyboardEvent) => {
    if (
      event.key === "Escape" &&
      menu.open &&
      !(event.target as Element).closest("dialog")
    ) {
      event.preventDefault();
      close(true);
    }
  };
  const other = (event: Event) => {
    if (event.target !== menu) close();
  };
  const toggle = () => {
    if (menu.open)
      menu.dispatchEvent(new Event("mappindo:menu-open", { bubbles: true }));
  };
  const select = (event: MouseEvent) => {
    const target = event.target as Element;
    if (!target.closest("dialog") && target.closest("a[href],button")) close();
  };
  root.addEventListener("pointerdown", outside, { capture: true });
  root.addEventListener("focusin", outside);
  root.addEventListener("keydown", key);
  root.addEventListener("mappindo:menu-open", other);
  menu.addEventListener("toggle", toggle);
  menu.addEventListener("click", select);
  return () => {
    root.removeEventListener("pointerdown", outside, { capture: true });
    root.removeEventListener("focusin", outside);
    root.removeEventListener("keydown", key);
    root.removeEventListener("mappindo:menu-open", other);
    menu.removeEventListener("toggle", toggle);
    menu.removeEventListener("click", select);
  };
}

export function useDismissableMenu(ref: RefObject<HTMLDetailsElement | null>) {
  useEffect(() => {
    if (ref.current) return bindDismissableMenu(ref.current);
  }, [ref]);
}
