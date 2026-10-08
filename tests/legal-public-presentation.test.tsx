import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { LegalArticle } from "@/components/legal-article";

describe("public legal presentation", () => {
  it("resolves publication placeholders using actual metadata, without changing preview text", () => {
    const version = { title: "Términos", body: "Versión [VERSIÓN PUBLICABLE] | Vigente desde [FECHA DE VIGENCIA]", publicVersion: "1.2", effectiveAt: "2026-10-07" };
    const html = renderToStaticMarkup(<LegalArticle version={version} publicView />);
    expect(html).not.toContain("[VERSIÓN PUBLICABLE]");
    expect(html).not.toContain("[FECHA DE VIGENCIA]");
    expect(html).toContain("1.2");
    expect(html).toContain("7 de octubre de 2026");
    expect(renderToStaticMarkup(<LegalArticle version={version} preview />)).toContain("[VERSIÓN PUBLICABLE]");
  });
  it("keeps the document shell and neutral state without exposing draft content", () => {
    const html = renderToStaticMarkup(<LegalArticle version={null} title="Términos de uso" publicView />);
    expect(html).toContain("Información legal");
    expect(html).toContain("<h1>Términos de uso</h1>");
    expect(html).toContain("Este documento aún no está disponible.");
    expect(html).not.toContain("Versión pendiente");
    expect(html).not.toContain("R02");
  });

  it("renders only real publication metadata and readable sections", () => {
    const html = renderToStaticMarkup(<LegalArticle publicView version={{
      title: "Términos de uso",
      publicVersion: "1.0",
      effectiveAt: "2026-09-24T00:00:00.000Z",
      body: "# Términos de uso\n\n## Alcance\n\nTexto del documento.\n\n### Detalles\n\n- Primero\n- Segundo",
    }} />);
    expect(html.match(/<h1>/g)).toHaveLength(1);
    expect(html).toContain("Versión 1.0");
    expect(html).toContain("24 de septiembre de 2026");
    expect(html).toContain("<h2>Alcance</h2>");
    expect(html).toContain("<h3>Detalles</h3>");
    expect(html).toContain("<ul><li>Primero</li><li>Segundo</li></ul>");
    expect(html).not.toContain("fecha pendiente");
  });
});
