import { expect, it, vi } from "vitest";
import { bindDismissableMenu } from "@/components/use-dismissable-menu";

function fixture() {
  const root = new EventTarget();
  const focus = vi.fn();
  const inside = { closest: () => null };
  const menu = Object.assign(new EventTarget(), {
    open: true,
    contains: (target: unknown) => target === inside,
    querySelector: () => ({ focus }),
  });
  const stop = bindDismissableMenu(
    menu as unknown as HTMLDetailsElement,
    root as unknown as Document,
  );
  const fire = (
    host: EventTarget,
    type: string,
    target: unknown = inside,
    fields = {},
  ) => {
    const event = new Event(type, { cancelable: true });
    Object.defineProperty(event, "target", { value: target });
    Object.assign(event, fields);
    host.dispatchEvent(event);
    return event;
  };
  return { root, menu, focus, inside, stop, fire };
}
it("dismisses on outside pointerdown without requiring blur, but preserves inside interaction", () => {
  const f = fixture();
  f.fire(f.root, "pointerdown");
  expect(f.menu.open).toBe(true);
  f.fire(f.root, "pointerdown", {});
  expect(f.menu.open).toBe(false);
  expect(f.focus).not.toHaveBeenCalled();
  f.stop();
});
it("Escape dismisses and returns focus, without intercepting a child dialog", () => {
  const f = fixture();
  f.fire(f.root, "keydown", { closest: () => ({}) }, { key: "Escape" });
  expect(f.menu.open).toBe(true);
  const event = f.fire(f.root, "keydown", f.inside, { key: "Escape" });
  expect(event.defaultPrevented).toBe(true);
  expect(f.menu.open).toBe(false);
  expect(f.focus).toHaveBeenCalledOnce();
  f.stop();
});
it("selection closes, while non-action content and dialog controls do not", () => {
  const f = fixture();
  f.fire(f.menu, "click");
  expect(f.menu.open).toBe(true);
  f.fire(f.menu, "click", { closest: () => ({}) });
  expect(f.menu.open).toBe(true);
  f.fire(f.menu, "click", {
    closest: (selector: string) => (selector === "dialog" ? null : {}),
  });
  expect(f.menu.open).toBe(false);
  f.stop();
});
it("opening a different menu dismisses the previous one and cleanup removes listeners", () => {
  const f = fixture();
  f.fire(f.root, "mappindo:menu-open", f.menu);
  expect(f.menu.open).toBe(true);
  f.fire(f.root, "mappindo:menu-open", {});
  expect(f.menu.open).toBe(false);
  f.stop();
  f.menu.open = true;
  f.fire(f.root, "pointerdown", {});
  expect(f.menu.open).toBe(true);
});
