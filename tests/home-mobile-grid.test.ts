import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const css = readFileSync(new URL("../src/app/globals.css", import.meta.url), "utf8");

function block(start: number) {
  const opening = css.indexOf("{", start);
  let depth = 1;
  for (let i = opening + 1; i < css.length; i++) {
    if (css[i] === "{") depth++;
    if (css[i] === "}") depth--;
    if (depth === 0) return css.slice(opening + 1, i);
  }
  throw new Error(`Unclosed CSS block at ${start}`);
}
it("sets one column below 480px, two at 480px and three on desktop", () => {
  const home = readFileSync(new URL("../src/components/discovery.tsx", import.meta.url), "utf8");
  expect(home).toContain('className="home-tour-grid"');
  expect(block(css.indexOf(".home-tour-grid {"))).toMatch(
    /grid-template-columns:\s*minmax\(0,\s*1fr\)/,
  );
  expect(block(css.indexOf("@media (min-width: 480px)"))).toMatch(
    /\.home-tour-grid\s*\{\s*grid-template-columns:\s*repeat\(2,\s*minmax\(0,\s*1fr\)\)/,
  );
  expect(block(css.indexOf("@media (min-width: 1051px)"))).toMatch(
    /\.home-tour-grid\s*\{\s*grid-template-columns:\s*repeat\(3,\s*minmax\(0,\s*1fr\)\)/,
  );
  expect(css).not.toMatch(/\.discovery \.discovery-grid\s*\{/);
  const discovery = readFileSync(new URL("../src/modules/tours/discovery.ts", import.meta.url), "utf8");
  expect(discovery).toContain("const size = 9;");
});

it("uses the Home grid master for Saved without a separate mobile breakpoint", () => {
  const saved = readFileSync(new URL("../src/app/saved/page.tsx", import.meta.url), "utf8");
  const polish = readFileSync(new URL("../src/app/ui-polish.css", import.meta.url), "utf8");
  expect(saved).toContain('className="home-tour-grid"');
  expect(saved).not.toContain('className="discovery-grid"');
  expect(saved).toContain('plans.length === 1 ? "saved-single"');
  expect(polish).toMatch(/\.saved-single \.home-tour-grid > \.tour-card\s*\{[^}]*grid-column:\s*1\s*\/\s*-1/);
  expect(polish).not.toContain(".saved-single .discovery-grid");
});
