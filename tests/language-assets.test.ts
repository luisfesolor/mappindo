import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync } from "node:fs";
import { Language } from "@/components/languages";
it.each(["es", "en", "de", "fr", "it", "pt"])(
  "uses supplied %s asset",
  (code) => {
    expect(existsSync("public/languages/" + code + ".svg")).toBe(true);
    const markup = renderToStaticMarkup(createElement(Language, { code }));
    expect(markup).toContain("/languages/" + code + ".svg");
    expect(markup).toContain(`<span class="language-code">${code.toUpperCase()}</span>`);
    expect(markup).not.toContain(".png");
  },
);
it("unknown language uses text without a wrong flag", () =>
  expect(
    renderToStaticMarkup(createElement(Language, { code: "ja" })),
  ).not.toContain("<img"));
