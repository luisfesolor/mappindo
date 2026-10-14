import { beforeEach, expect, it, vi } from "vitest";
import type { ReactElement } from "react";
const state = vi.hoisted(() => ({ open: vi.fn(), busy: false }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useId: () => "media-test",
  useRef: () => ({ current: null }),
  useState: vi.fn(),
}));
import { useState } from "react";
import { ProfileMediaDialog } from "@/components/profile-media-dialog";
beforeEach(() => {
  vi.mocked(useState).mockReset();
  state.open.mockReset();
});
function dialog(busy = false) {
  vi.mocked(useState)
    .mockReturnValueOnce([true, state.open])
    .mockReturnValueOnce([busy, vi.fn()])
    .mockReturnValueOnce(["", vi.fn()])
    .mockReturnValueOnce([true, vi.fn()]);
  const tree = ProfileMediaDialog({ kind: "avatar", children: null });
  return (tree.props.children as ReactElement<{
    onClose: (event: unknown) => void;
    onCancel: (event: unknown) => void;
  }>[]).find((child) => child.type === "dialog")!.props;
}
it("keeps the parent picker mounted when its crop dialog closes", () => {
  const handlers = dialog();
  const parent = {};
  handlers.onClose({ target: {}, currentTarget: parent });
  expect(state.open).not.toHaveBeenCalled();
  handlers.onClose({ target: parent, currentTarget: parent });
  expect(state.open).toHaveBeenCalledWith(false);
});
it("protects the busy parent from Escape without intercepting crop cancellation", () => {
  const handlers = dialog(true);
  const parent = {};
  const preventDefault = vi.fn();
  handlers.onCancel({ target: {}, currentTarget: parent, preventDefault });
  expect(preventDefault).not.toHaveBeenCalled();
  handlers.onCancel({ target: parent, currentTarget: parent, preventDefault });
  expect(preventDefault).toHaveBeenCalledOnce();
});
