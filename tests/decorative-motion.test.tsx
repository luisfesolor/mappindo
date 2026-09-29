import { afterEach, beforeEach, expect, it, vi } from "vitest";

type Effect = { run: () => void | (() => void); deps?: readonly unknown[] };
const hooks = vi.hoisted(() => ({
  effects: [] as Effect[],
  pathname: "/",
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useEffect: (run: Effect["run"], deps?: Effect["deps"]) =>
    hooks.effects.push({ run, deps }),
}));
vi.mock("next/navigation", () => ({ usePathname: () => hooks.pathname }));
import { DecorativeMotion } from "@/components/decorative-motion";

class MotionElement {
  private attributes = new Map<string, string>();
  constructor(kind: "create-plan" | "footer") {
    this.attributes.set("data-motion", kind);
  }
  getAttribute(name: string) {
    return this.attributes.get(name) ?? null;
  }
  setAttribute(name: string, value: string) {
    this.attributes.set(name, value);
  }
  get active() {
    return this.getAttribute("data-motion-active") === "true";
  }
}

class Observer {
  static instances: Observer[] = [];
  observed = new Set<MotionElement>();
  disconnected = false;
  constructor(
    private callback: (
      entries: {
        target: MotionElement;
        isIntersecting: boolean;
        intersectionRatio: number;
      }[],
    ) => void,
  ) {
    Observer.instances.push(this);
  }
  observe(element: MotionElement) {
    this.observed.add(element);
  }
  disconnect() {
    this.disconnected = true;
    this.observed.clear();
  }
  // May deliver a notification already queued before disconnect().
  notify(...entries: [MotionElement, number][]) {
    this.callback(
      entries.map(([target, intersectionRatio]) => ({
        target,
        intersectionRatio,
        isIntersecting: intersectionRatio > 0,
      })),
    );
  }
}

let elements: MotionElement[];
let documentMock: EventTarget & {
  hidden: boolean;
  querySelectorAll: ReturnType<typeof vi.fn>;
};
let media: EventTarget & { matches: boolean };
let committed: (Effect & { cleanup?: () => void })[];

// Use the repository's hook-mock approach, but actually run effects and their
// dependency cleanup. The DOM/observer are fakes; this is not browser animation QA.
function render() {
  hooks.effects = [];
  DecorativeMotion({ children: null });
  const changed = hooks.effects.map(
    (effect, index) =>
      !committed[index] ||
      !effect.deps ||
      !committed[index].deps ||
      effect.deps.length !== committed[index].deps!.length ||
      effect.deps.some(
        (value, i) => !Object.is(value, committed[index].deps![i]),
      ),
  );
  changed.forEach((change, index) => {
    if (change) committed[index]?.cleanup?.();
  });
  hooks.effects.forEach((effect, index) => {
    if (changed[index])
      committed[index] = { ...effect, cleanup: effect.run() || undefined };
  });
}
function unmount() {
  committed.forEach((effect) => effect.cleanup?.());
  committed = [];
}
const observer = () => Observer.instances.at(-1)!;

beforeEach(() => {
  hooks.pathname = "/";
  committed = [];
  Observer.instances = [];
  elements = [
    new MotionElement("create-plan"),
    new MotionElement("create-plan"),
    new MotionElement("footer"),
  ];
  documentMock = Object.assign(new EventTarget(), {
    hidden: false,
    querySelectorAll: vi.fn(() => elements),
  });
  media = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("document", documentMock);
  vi.stubGlobal("window", { matchMedia: vi.fn(() => media) });
  vi.stubGlobal("IntersectionObserver", Observer);
});
afterEach(() => {
  unmount();
  vi.unstubAllGlobals();
});

it("animates only the first sufficiently visible CTA plus the visible footer", () => {
  render();
  expect(elements.map((element) => element.active)).toEqual([
    false,
    false,
    false,
  ]);
  observer().notify([elements[1], 1], [elements[2], 0.75], [elements[0], 0.49]);
  expect(elements.map((element) => element.active)).toEqual([
    false,
    true,
    true,
  ]);
  observer().notify([elements[0], 0.5]);
  expect(elements.map((element) => element.active)).toEqual([
    true,
    false,
    true,
  ]);
  observer().notify([elements[0], 0], [elements[2], 0.2]);
  expect(elements.map((element) => element.active)).toEqual([
    false,
    true,
    false,
  ]);
});

it("pauses all observed decoration when hidden and follows reduced-motion changes", () => {
  render();
  observer().notify([elements[0], 1], [elements[2], 1]);
  documentMock.hidden = true;
  documentMock.dispatchEvent(new Event("visibilitychange"));
  expect(elements.every((element) => !element.active)).toBe(true);
  documentMock.hidden = false;
  media.matches = true;
  documentMock.dispatchEvent(new Event("visibilitychange"));
  expect(elements.every((element) => !element.active)).toBe(true);
  media.matches = false;
  media.dispatchEvent(new Event("change"));
  expect(elements.map((element) => element.active)).toEqual([
    true,
    false,
    true,
  ]);
});

it("replaces route observers and removes listeners and active flags on unmount", () => {
  const removedDocumentListener = vi.spyOn(documentMock, "removeEventListener");
  const removedMediaListener = vi.spyOn(media, "removeEventListener");
  render();
  const previous = observer();
  previous.notify([elements[0], 1], [elements[2], 1]);
  const oldElements = elements;
  elements = [new MotionElement("create-plan"), new MotionElement("footer")];
  hooks.pathname = "/contacto";
  render();
  expect(previous.disconnected).toBe(true);
  expect(oldElements.every((element) => !element.active)).toBe(true);
  expect([...observer().observed]).toEqual(elements);
  observer().notify([elements[0], 1], [elements[1], 1]);
  unmount();
  expect(observer().disconnected).toBe(true);
  expect(elements.every((element) => !element.active)).toBe(true);
  expect(removedDocumentListener).toHaveBeenCalledWith(
    "visibilitychange",
    expect.any(Function),
  );
  expect(removedMediaListener).toHaveBeenCalledWith(
    "change",
    expect.any(Function),
  );
});

it("ignores an intersection callback queued before route observer cleanup", () => {
  render();
  const oldObserver = observer();
  hooks.pathname = "/contacto";
  render();
  expect(oldObserver.disconnected).toBe(true);
  oldObserver.notify([elements[0], 1], [elements[2], 1]);
  expect(elements.every((element) => !element.active)).toBe(true);
});
