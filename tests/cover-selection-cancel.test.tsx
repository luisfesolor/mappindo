import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";

const hooks = vi.hoisted(() => ({
  values: [] as unknown[],
  refs: [] as { current: unknown }[],
  index: 0,
  refIndex: 0,
}));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useState: (initial: unknown) => {
    const index = hooks.index++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [hooks.values[index], (value: unknown) => (hooks.values[index] = value)];
  },
  useRef: (initial: unknown) => {
    const index = hooks.refIndex++;
    return (hooks.refs[index] ??= { current: initial });
  },
  useEffect: () => {},
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/profile-media-dialog", () => ({
  useMediaDialog: () => null,
  ProfileMediaActions: () => null,
}));
import { CoverPicker } from "@/components/cover-picker";
import { Upload } from "@/components/upload";

function uploadTab() {
  hooks.index = 0;
  hooks.refIndex = 0;
  hooks.values[1] = "photo";
  const tree = CoverPicker({
    selected: "cartagena",
    mode: "PRESET",
    url: "/profile-covers/cartagena.png",
    customUrl: "/demo/plans/candelaria-photo.webp",
    embedded: true,
  });
  const body = (tree.props.children as ReactElement[]).find(
    (child) => child?.type === "div",
  )! as ReactElement<{ children: ReactElement[] }>;
  const uploadContainer = body.props.children.find(
    (child) => child?.type === "div" && (child.props as {style?: unknown}).style,
  )! as ReactElement<{children: ReactElement}>;
  expect(uploadContainer.props.children.type).toBe(Upload);
  return uploadContainer.props.children.props as {
    onSelectionPending: (pending: boolean) => void;
  };
}
beforeEach(() => {
  hooks.values = [];
  hooks.refs = [];
});

it("restores the previous cover selection when a replacement is canceled", () => {
  const initial = uploadTab();
  expect(hooks.values[5]).toBe("cartagena");
  initial.onSelectionPending(true);
  expect(hooks.values[5]).toBe("photo");
  uploadTab().onSelectionPending(false);
  expect(hooks.values[5]).toBe("cartagena");
});
