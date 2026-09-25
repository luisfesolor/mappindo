import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

const source = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

it("keeps the public footer as a centered brand block with four legal links", () => {
  const layout = source("../src/app/layout.tsx");
  const css = source("../src/app/globals.css");
  expect(layout).toContain('<nav className="footer-legal-nav" aria-label="Documentos legales">');
  for (const key of ["USER_TERMS", "PRIVACY_POLICY", "PROVIDER_TERMS", "RISK_ACKNOWLEDGEMENT"])
    expect(layout).toContain(`legalDocuments.${key}.path`);
  expect(layout).toContain('src="/brand/logo-admin.svg"');
  const footerStyles = css.match(/footer\s*\{([^}]*)\}/)?.[1] ?? "";
  expect(footerStyles).toContain("background: var(--cyan-deep)");
  expect(footerStyles).not.toMatch(/border-bottom:/);
  expect(css).toMatch(/footer\s*\{[^}]*flex-direction:\s*column/);
  expect(css).toMatch(/footer \.footer-legal-nav\s*\{[^}]*flex-wrap:\s*wrap;[^}]*justify-content:\s*center/);
  expect(css).toMatch(/footer \.footer-legal-nav a:focus-visible\s*\{[^}]*outline-color:\s*var\(--neutral-raised\)/);
});

it("keeps the approved registration and login headings distinct", () => {
  const register = source("../src/app/register/page.tsx");
  const login = source("../src/app/login/page.tsx");
  expect(register).toContain('<p className="eyebrow">¡Hola!</p>');
  expect(register).toContain('<h1>Qué bueno tenerte por aquí :)</h1>');
  expect(login).toContain('<p className="eyebrow">¡Hola!</p>');
  expect(login).toContain('<h1>Qué bueno verte :)</h1>');
});
