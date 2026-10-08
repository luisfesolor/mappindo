import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { homePath } from "@/modules/tours/home-url";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

it("keeps default and legacy Home URLs canonical without viewport state", () => {
  expect(homePath({})).toBe("/");
  expect(homePath({ pageSize: "9" })).toBe("/");
  expect(homePath({ pageSize: "6" })).toBe("/");
  expect(homePath({ category: "food", pageSize: "9" })).toBe("/?category=food");
  expect(homePath({ q: "cafe", destination: "Bogotá", category: "food", sort: "price", page: "2", pageSize: "6" }))
    .toBe("/?q=cafe&destination=Bogot%C3%A1&category=food&sort=price&page=2");
  const home = source("../src/app/page.tsx");
  expect(home).toContain('publicMetadata(siteTitle, siteDescription, homePath(params))');
  expect(home).toContain('if ("pageSize" in params) redirect(homePath(params))');
});

it("keeps a fixed nine-result page while leaving real filter and page links intact", () => {
  const catalog = source("../src/modules/tours/discovery.ts");
  const view = source("../src/components/discovery.tsx");
  expect(catalog).toContain("const size = 9;");
  expect(view).toContain('url.searchParams.set("page", String(next))');
  expect(view).toContain('s.set("category", id)');
  expect(view).toContain('name="q"');
  expect(view).not.toContain("pageSize");
  expect(catalog).not.toContain("params.pageSize");
});
