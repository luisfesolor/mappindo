import { beforeEach, expect, it, vi } from "vitest";
import { isValidElement, type ReactElement, type ReactNode } from "react";
const hooks = vi.hoisted(() => ({ values: [] as unknown[], index: 0 }));
vi.mock("react", async (original) => ({
  ...(await original<typeof import("react")>()),
  useId: () => "account-test",
  useRef: () => ({ current: null }),
  useState: (initial: unknown) => {
    const index = hooks.index++;
    if (!(index in hooks.values)) hooks.values[index] = initial;
    return [hooks.values[index], (value: unknown) => { hooks.values[index] = value; }];
  },
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/modules/auth/client", () => ({ authClient: {} }));
import { AccountSettingsDialog } from "@/components/account-settings-dialog";
import { AccountSettings } from "@/components/account-settings";
function find(node: ReactNode, type: unknown): ReactElement<Record<string, unknown>> | undefined {
  if (Array.isArray(node)) return node.map(child => find(child, type)).find(Boolean);
  if (!isValidElement<{children?: ReactNode}>(node)) return;
  if (node.type === type) return node as ReactElement<Record<string, unknown>>;
  return find(node.props.children, type);
}
function render() {
  hooks.index = 0;
  return AccountSettingsDialog({ name: "Persona QA", hasPassword: true });
}
beforeEach(() => { hooks.values = [true, false, "password", "Borrador QA"]; });
it("unmounts all password fields on close while retaining only the name draft", () => {
  const tree = render();
  expect(find(tree, AccountSettings)?.props.section).toBe("password");
  (find(tree, "dialog")!.props.onClose as () => void)();
  expect(find(render(), AccountSettings)).toBeUndefined();
  expect(hooks.values[3]).toBe("Borrador QA");
  hooks.values[0] = true;
  hooks.values[2] = "name";
  expect(find(render(), AccountSettings)?.props.nameDraft).toBe("Borrador QA");
});
