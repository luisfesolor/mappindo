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
    return [
      hooks.values[index],
      (value: unknown) => {
        hooks.values[index] = value;
      },
    ];
  },
  useRef: (initial: unknown) => {
    const index = hooks.refIndex++;
    return (hooks.refs[index] ??= { current: initial });
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/components/profile-media-dialog", () => ({
  useMediaDialog: () => null,
  ProfileMediaActions: () => null,
}));
import { AvatarPicker } from "@/components/avatar-picker";
import { Upload } from "@/components/upload";

function photoTab() {
  const render = () => {
    hooks.index = 0;
    hooks.refIndex = 0;
    return AvatarPicker({
      selected: "avatar_01",
      mode: "PRESET",
      photoUrl: "/demo/plans/candelaria-photo.webp",
    });
  };
  let tree = render();
  if (hooks.values[2] === "preset") {
    hooks.values[2] = "photo";
    tree = render();
  }
  const children = tree.props.children as ReactElement[];
  const uploadContainer = children.find((child) => child?.type === "div" && (child.props as {style?: unknown}).style) as ReactElement<{children: ReactElement}>;
  expect(uploadContainer.props.children.type).toBe(Upload);
  return uploadContainer.props.children.props as {
    onSelectionPending: (pending: boolean) => void;
  };
}
beforeEach(() => {
  hooks.values = [];
  hooks.refs = [];
});

it("restores the previous preset when an image selection is explicitly discarded", () => {
  const initial = photoTab();
  expect(hooks.values[1]).toBe("avatar_01");
  initial.onSelectionPending(true);
  expect(hooks.values[1]).toBe("photo");
  photoTab().onSelectionPending(false);
  expect(hooks.values[1]).toBe("avatar_01");
});
