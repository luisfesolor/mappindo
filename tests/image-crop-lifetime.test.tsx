import { afterEach, expect, it, vi } from "vitest";
const effects = vi.hoisted(() => [] as (() => void | (() => void))[]);
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useRef: () => ({ current: null }),
  useState: (value: unknown) => [value, vi.fn()],
  useEffect: (effect: () => void | (() => void)) => { effects.push(effect); },
}));
import { ImageCrop } from "@/components/image-crop";
afterEach(() => { effects.length = 0; vi.unstubAllGlobals(); vi.restoreAllMocks(); });
it("does not start loading the revoked URL during Strict Mode effect replay", async () => {
  const load = vi.fn(), remove = vi.fn(), focus = vi.fn();
  vi.stubGlobal("Image", class {
    onload = null;
    onerror = null;
    set src(value: string) { load(value); }
    removeAttribute = remove;
  });
  vi.stubGlobal("document", { activeElement: { focus } });
  vi.spyOn(URL, "createObjectURL").mockReturnValue("blob:qa-image");
  const revoke = vi.spyOn(URL, "revokeObjectURL").mockImplementation(() => {});
  ImageCrop({ file: new File(["qa"], "qa.png", {type: "image/png"}), kind: "AVATAR", onCancel: vi.fn(), onReselect: vi.fn(), onConfirm: vi.fn() });
  const cleanup = effects[0]() as () => void;
  cleanup();
  await Promise.resolve();
  expect(load).not.toHaveBeenCalled();
  expect(remove).toHaveBeenCalledWith("src");
  expect(revoke).toHaveBeenCalledWith("blob:qa-image");
  const cleanupLive = effects[0]() as () => void;
  await Promise.resolve();
  expect(load).toHaveBeenCalledOnce();
  cleanupLive();
  expect(focus).toHaveBeenCalledWith({ preventScroll: true });
});
