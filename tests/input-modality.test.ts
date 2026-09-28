import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { keyboardNavigationKey } from "@/lib/input-modality";

it("activates keyboard navigation only for Tab", () => {
  expect(keyboardNavigationKey("Tab")).toBe(true);
  for (const key of ["Enter", " ", "Escape", "ArrowDown"])
    expect(keyboardNavigationKey(key)).toBe(false);
});

it("tracks pointer and touch and suppresses pointer-only link rings", () => {
  const component = readFileSync(new URL("../src/components/input-modality.tsx", import.meta.url), "utf8");
  const css = readFileSync(new URL("../src/app/ui-polish.css", import.meta.url), "utf8");
  expect(component).toContain('window.addEventListener("pointerdown", pointer, true)');
  expect(component).toContain('window.addEventListener("touchstart", pointer, true)');
  expect(component).toContain('root.dataset.inputModality = "pointer"');
  expect(css).toMatch(/:root\[data-input-modality="pointer"\]\s+:is\(button, a, summary\):focus-visible/);
  expect(css).toMatch(/:is\(button, a, summary\):focus-visible\s*\{[^}]*outline-width:\s*2px/);
});
