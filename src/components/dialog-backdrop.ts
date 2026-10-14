import { useRef, type MouseEvent, type PointerEvent } from "react";

export function outsideDialog(event: { target: EventTarget; currentTarget: HTMLDialogElement; clientX: number; clientY: number }) {
  if (event.target !== event.currentTarget) return false;
  const box = event.currentTarget.getBoundingClientRect();
  return event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom;
}

export function useDialogBackdrop(busy: boolean, close: () => void) {
  const startedOutside = useRef(false);
  return {
    onPointerDown: (event: PointerEvent<HTMLDialogElement>) => {
      startedOutside.current = outsideDialog(event);
    },
    onClick: (event: MouseEvent<HTMLDialogElement>) => {
      const dismiss = startedOutside.current && outsideDialog(event);
      startedOutside.current = false;
      if (dismiss && !busy && !event.currentTarget.querySelector("dialog[open]")) close();
    },
  };
}
