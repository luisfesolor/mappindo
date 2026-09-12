import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { existsSync } from "node:fs";
import { Language } from "@/components/languages";
it.each(["es", "en", "de", "fr", "it", "pt"])(
  "uses supplied %s asset",
  (code) => {
    expect(existsSync("public/languages/lang-" + code + ".png")).toBe(true);
    expect(renderToStaticMarkup(createElement(Language, { code }))).toContain(
      "lang-" + code + ".png",
    );
  },
);
it("unknown language uses text without a wrong flag", () =>
  expect(
    renderToStaticMarkup(createElement(Language, { code: "ja" })),
  ).not.toContain("<img"));
