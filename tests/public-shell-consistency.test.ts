import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

it("keeps the public footer accessible with real links and lightweight decorative artwork", () => {
  const layout = source("../src/app/layout.tsx");
  const css = source("../src/app/globals.css");
  expect(layout).toContain('<div className="footer-columns">');
  expect(layout).toContain('<nav aria-label="Mappindo">');
  expect(layout).toContain('<Image src="/brand/logo-admin.svg" alt="Mappindo"');
  expect(layout).toContain('<nav aria-label="Documentos legales">');
  expect(layout).toContain('<div className="footer-contact">');
  for (const path of ["/hosts", "/saved", "/contacto"]) expect(layout).toContain(`href="${path}"`);
  for (const field of ["general", "support"]) expect(layout).toContain(`mailto:${'${siteContact.' + field + '}'}`);
  for (const key of ["USER_TERMS", "PRIVACY_POLICY", "PROVIDER_TERMS", "RISK_ACKNOWLEDGEMENT"])
    expect(layout).toContain(`legalDocuments.${key}.path`);
  expect(layout).toContain('<div className="footer-secondary">');
  expect(layout).not.toContain("footer-wordmark");
  expect(css).toMatch(/footer \.footer-columns a\s*\{[^}]*font-weight:\s*400/);
  const copyrightStyles = css.match(/footer \.footer-secondary\s*\{([^}]*)\}/)?.[1] ?? "";
  expect(copyrightStyles).not.toMatch(/border|box-shadow|background/);
  // CSS decoration is absent from the accessibility tree and cannot intercept links.
  for (const asset of ["footer-edge.svg", "footer-relief.svg"]) {
    expect(css).toContain(`url("/brand/${asset}")`);
    const artwork = source(`../public/brand/${asset}`);
    expect(Buffer.byteLength(artwork)).toBeLessThan(4096);
    expect(artwork).not.toMatch(/<(?:script|image|foreignObject)\b/);
  }
  for (const layer of ["before", "after"])
    expect(css).toMatch(new RegExp(`footer::${layer}\\s*\\{[^}]*pointer-events:\\s*none`));
  expect(css).not.toContain("footer-atmosphere.png");
  expect(css).toMatch(/body > footer \.footer-columns\s*\{[^}]*grid-template-columns:\s*minmax\(0, 1fr\)/);
});

it("keeps the approved registration and login headings distinct", () => {
  const register = source("../src/app/register/page.tsx");
  const login = source("../src/app/login/page.tsx");
  expect(register).toContain('<p className="eyebrow">¡Hola!</p>');
  expect(register).toContain('<h1>Qué bueno tenerte por aquí :)</h1>');
  expect(login).toContain('<p className="eyebrow">¡Hola!</p>');
  expect(login).toContain('<h1>Qué bueno verte :)</h1>');
});
