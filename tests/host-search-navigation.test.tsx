import { beforeEach, expect, it, vi } from "vitest";
import {
  Children,
  isValidElement,
  type ReactElement,
  type ReactNode,
} from "react";

const mocks = vi.hoisted(() => ({
  push: vi.fn(),
  setters: Array.from({ length: 4 }, () => vi.fn()),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: mocks.push }) }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useId: () => "hosts-test",
  useRef: () => ({ current: null }),
  useEffect: vi.fn(),
  useState: vi.fn(),
}));
import { useState } from "react";
import Link from "next/link";
import { HostSearchInput } from "@/components/host-search-input";

beforeEach(() => vi.clearAllMocks());
function suggestions(active = 0) {
  vi.mocked(useState)
    .mockReturnValueOnce(["Martin", mocks.setters[0]])
    .mockReturnValueOnce([true, mocks.setters[1]])
    .mockReturnValueOnce([active, mocks.setters[2]])
    .mockReturnValueOnce([
      [{ id: "stable-host-id", displayName: "Martín Díaz" }],
      mocks.setters[3],
    ]);
  return HostSearchInput({ initialQuery: "Martin" });
}
function find(
  node: ReactNode,
  type: ReactElement["type"],
): ReactElement<Record<string, unknown>> {
  let found: ReactElement<Record<string, unknown>> | undefined;
  function visit(child: ReactNode) {
    if (!isValidElement<Record<string, unknown>>(child) || found) return;
    if (child.type === type) found = child;
    else Children.forEach(child.props.children as ReactNode, visit);
  }
  visit(node);
  if (!found) throw Error("Expected element was not rendered");
  return found;
}
it("exposes a real profile link by ID without intercepting modified clicks", () => {
  const link = find(suggestions(), Link);
  expect(link.props.href).toBe("/hosts/stable-host-id");
  expect(link.props.children).toBe("Martín Díaz");
  const event = {
    stopPropagation: vi.fn(),
    preventDefault: vi.fn(),
    ctrlKey: true,
  };
  (link.props.onClick as (e: typeof event) => void)(event);
  expect(event.stopPropagation).toHaveBeenCalledOnce();
  expect(event.preventDefault).not.toHaveBeenCalled();
  expect(mocks.push).not.toHaveBeenCalled();
});
it("Enter opens the selected profile while unselected Enter remains catalog search", () => {
  const selected = find(suggestions(), "input");
  const event = { key: "Enter", preventDefault: vi.fn() };
  (selected.props.onKeyDown as (e: typeof event) => void)(event);
  expect(mocks.push).toHaveBeenCalledWith("/hosts/stable-host-id");
  expect(event.preventDefault).toHaveBeenCalledOnce();
  mocks.push.mockClear();
  event.preventDefault.mockClear();
  const unselected = find(suggestions(-1), "input");
  (unselected.props.onKeyDown as (e: typeof event) => void)(event);
  expect(mocks.push).not.toHaveBeenCalled();
  expect(event.preventDefault).not.toHaveBeenCalled();
});
