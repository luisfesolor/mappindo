import { expect, it, vi } from "vitest";
import type { MouseEvent, PointerEvent } from "react";
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: () => ({ current: false }),
}));
import { outsideDialog, useDialogBackdrop } from "@/components/dialog-backdrop";

function fixture(nested = false) {
  const dialog = {
    getBoundingClientRect: () => ({ left: 100, right: 300, top: 100, bottom: 300 }),
    querySelector: () => nested ? {} : null,
  } as unknown as HTMLDialogElement;
  const event = (x: number, y: number, target: EventTarget = dialog) => ({
    target, currentTarget: dialog, clientX: x, clientY: y,
  }) as PointerEvent<HTMLDialogElement> & MouseEvent<HTMLDialogElement>;
  return { dialog, event };
}
it("distinguishes the backdrop from dialog padding and children", () => {
  const { event } = fixture();
  expect(outsideDialog(event(50, 200))).toBe(true);
  expect(outsideDialog(event(200, 350))).toBe(true);
  expect(outsideDialog(event(100, 200))).toBe(false);
  expect(outsideDialog(event(200, 200))).toBe(false);
  expect(outsideDialog(event(50, 200, {} as EventTarget))).toBe(false);
});
it("closes only when both the pointer press and click occur outside", () => {
  const { event } = fixture();
  const close = vi.fn();
  const handlers = useDialogBackdrop(false, close);
  handlers.onPointerDown(event(200, 200));
  handlers.onClick(event(50, 200));
  expect(close).not.toHaveBeenCalled();
  handlers.onPointerDown(event(50, 200));
  handlers.onClick(event(200, 200));
  expect(close).not.toHaveBeenCalled();
  handlers.onPointerDown(event(50, 200));
  handlers.onClick(event(50, 200));
  expect(close).toHaveBeenCalledOnce();
  handlers.onClick(event(50, 200));
  expect(close).toHaveBeenCalledOnce();
});
it.each([[true, false], [false, true]])("protects busy operations and open nested dialogs (%s, %s)", (busy, nested) => {
  const { event } = fixture(nested);
  const close = vi.fn();
  const handlers = useDialogBackdrop(busy, close);
  handlers.onPointerDown(event(50, 200));
  handlers.onClick(event(50, 200));
  expect(close).not.toHaveBeenCalled();
});
