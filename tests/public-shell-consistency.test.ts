import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeEach, expect, it, vi } from "vitest";

const mock = vi.hoisted(() => ({ pathname: vi.fn(() => "/") }));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({
  usePathname: mock.pathname,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
vi.mock("@/modules/storage/s3", () => ({
  publicImage: (key: string) => `/${key}`,
}));
import { SiteFooter } from "@/components/site-footer";
import { PublicChrome } from "@/components/public-chrome";
import { HeaderBrand } from "@/components/header-brand";
import { HeaderNav } from "@/components/header-nav";
import { StickySiteHeader } from "@/components/sticky-site-header";
import { TourBuilder } from "@/components/tour-builder";
import { legalDocuments } from "@/modules/legal/constants";
import { siteContact } from "@/lib/site-contact";

const source = (path: string) =>
  readFileSync(new URL(path, import.meta.url), "utf8");
const renderFooter = () => renderToStaticMarkup(createElement(SiteFooter));
beforeEach(() => mock.pathname.mockReturnValue("/"));

it("keeps the public header navigation free of a motion pause button", () => {
  const html = renderToStaticMarkup(createElement(HeaderNav));
  expect(html).toContain("Guías locales");
  expect(html).toContain("Guardados");
  expect(html).not.toMatch(/<button\b|Pausar movimiento|aria-pressed/);
});

it("renders real footer navigation and one centered official brand close without a pause control", () => {
  const html = renderFooter();
  expect(html).toContain('<nav aria-label="Mappindo">');
  expect(html).toContain('<nav aria-label="Documentos legales">');
  for (const path of [
    "/hosts",
    "/saved",
    "/contacto",
    ...Object.values(legalDocuments).map((document) => document.path),
  ])
    expect(html).toContain(`href="${path}"`);
  for (const address of [siteContact.general, siteContact.support])
    expect(html).toContain(`href="mailto:${address}"`);
  expect(html.match(/<img\b/g)).toHaveLength(1);
  expect(html).toContain('src="/brand/logo-admin.svg"');
  expect(html).toContain('aria-label="Mappindo, inicio"');
  expect(html).not.toMatch(/Pausar movimiento|Pausar animaciones|aria-pressed/);
  expect(html).toContain('data-motion-active="false"');
  expect(html).not.toMatch(
    /newsletter|tel:|footer-wordmark|facebook|instagram/i,
  );
});

it("keeps footer artwork decorative and light, with motion paused until enabled", () => {
  const html = renderFooter();
  const relief =
    html.match(
      /<div class="footer-relief" aria-hidden="true">([\s\S]*?)<\/div>/,
    )?.[1] ?? "";
  expect(relief.match(/<svg\b/g)).toHaveLength(6);
  expect(relief.match(/footer-relief-standard/g)).toHaveLength(3);
  expect(relief.match(/footer-relief-wide/g)).toHaveLength(3);
  expect(Buffer.byteLength(relief)).toBeLessThan(4096);
  expect(relief).not.toMatch(/<(?:script|image|foreignObject)\b/);
  const css = source("../src/app/globals.css");
  expect(css).toMatch(/\.footer-relief\s*\{[^}]*pointer-events:\s*none/);
  expect(css).toMatch(
    /\.footer-relief svg\s*\{[^}]*animation-play-state:\s*paused/,
  );
  expect(css).toMatch(
    /prefers-reduced-motion:\s*reduce[^}]*\.footer-relief svg\s*\{\s*animation:\s*none/,
  );
  const edge = source("../public/brand/footer-edge.svg");
  expect(Buffer.byteLength(edge)).toBeLessThan(4096);
  expect(edge).not.toMatch(/<(?:script|image|foreignObject)\b/);
  const wideEdge = source("../public/brand/footer-edge-wide.svg");
  expect(Buffer.byteLength(wideEdge)).toBeLessThan(4096);
  expect(wideEdge).not.toMatch(/<(?:script|image|foreignObject)\b/);
  expect(css).toContain("@media (min-width: 2200px)");
  expect(css).toContain(".footer-relief .footer-relief-standard { display: none; }");
  expect(css).not.toContain("footer-atmosphere.png");
  expect(css).toMatch(
    /\.site-footer \.footer-columns a\s*\{[^}]*font-weight:\s*400/,
  );
  expect(
    css.match(/\.site-footer \.footer-secondary\s*\{([^}]*)\}/)?.[1],
  ).not.toMatch(/border|box-shadow|background/);
});

it.each([
  "/admin",
  "/admin/users",
  "/provider/experiences/new",
  "/provider/experiences/qa-plan",
])("does not add public chrome to %s", (pathname) => {
  mock.pathname.mockReturnValue(pathname);
  expect(
    renderToStaticMarkup(
      createElement(PublicChrome, null, createElement(SiteFooter)),
    ),
  ).toBe("");
});

it.each([
  "/",
  "/contacto",
  "/profile",
  "/provider/experiences/qa-plan/departures",
])("retains public chrome on %s", (pathname) => {
  mock.pathname.mockReturnValue(pathname);
  expect(
    renderToStaticMarkup(
      createElement(PublicChrome, null, createElement(SiteFooter)),
    ),
  ).toContain('class="site-footer"');
});

it("uses the public header brand and header shell in Creator without public navigation", () => {
  const publicHeader = renderToStaticMarkup(
    createElement(StickySiteHeader, null, createElement(HeaderBrand)),
  );
  const creator = renderToStaticMarkup(
    createElement(TourBuilder, {
      provider: {
        displayName: "Creadora QA",
        type: "LOCAL_HOST",
        verifications: [],
      },
      account: createElement(
        "button",
        { type: "button", "aria-label": "Tu cuenta" },
        "QA",
      ),
    }),
  );
  const header = creator.match(/<header\b[\s\S]*?<\/header>/)?.[0] ?? "";
  expect(header).toContain('class="site-header"');
  expect(header).toContain('data-variant="creator"');
  expect(header.match(/<img\b[^>]+>/)?.[0]).toBe(
    publicHeader.match(/<img\b[^>]+>/)?.[0],
  );
  expect(header).toContain("Guardar y salir");
  expect(header).toContain('aria-label="Tu cuenta"');
  expect(header).not.toMatch(/<nav\b|Guías locales|Guardados/);
  const css = source("../src/app/ui-polish.css");
  expect(css).toMatch(
    /\.site-header\[data-variant="creator"\]\s*\{[^}]*grid-template-rows:\s*44px\s*;/,
  );
});

it("scopes compact custom checkbox and radio presentation away from Admin themes", () => {
  const css = source("../src/app/globals.css");
  expect(css).toMatch(
    /:where\(body:not\(:has\(\[data-admin-shell\]\)\)\) input:is\(\[type="checkbox"\], \[type="radio"\]\)\s*\{[^}]*width:\s*19px/,
  );
  expect(css).toMatch(/\.legal-consent\s*\{[^}]*align-items:\s*flex-start/);
});

it("keeps distinct greetings in the shared Auth shell", () => {
  const register = source("../src/app/register/page.tsx");
  const login = source("../src/app/login/page.tsx");
  expect(register).toContain('<AuthShell eyebrow="¡Hola!" title="Qué bueno tenerte por aquí :)" accentSuffix=":)">');
  expect(login).toContain('<AuthShell eyebrow="¡Hola!" title="Qué bueno verte :)" accentSuffix=":)">');
});
