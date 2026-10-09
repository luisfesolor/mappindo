import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import Contacto from "@/app/contacto/page";
import { ReportPlan } from "@/components/report-plan";
import { reportReasons } from "@/modules/reports/domain";
import { siteContact } from "@/lib/site-contact";

describe("Trust and support public content", () => {
  it("shows the four approved reasons and a secondary plan action", () => {
    const html = renderToStaticMarkup(
      <ReportPlan
        id="tour-qa"
        planPath="/experiences/bogota/tour-qa"
        authenticated
      />,
    );
    expect(html).toContain("Reportar este plan");
    expect(html).toContain("Cuéntanos qué ocurrió");
    expect(html).toContain("Enviar reporte");
    expect(html).toContain("Cancelar");
    expect(html).toContain('minLength="10"');
    expect(html).toContain('maxLength="2000"');
    for (const [value, label] of reportReasons) {
      expect(html).toContain(`value="${value}"`);
      expect(html).toContain(label);
    }
    expect(reportReasons).toHaveLength(4);
  });
  it("renders one public contact page with the approved shared support address", () => {
    const html = renderToStaticMarkup(<Contacto />);
    expect(html).toContain("AYUDA Y CONTACTO");
    expect(html.replace(/<[^>]*>/g, "")).toContain("Estamos para ayudarte.");
    expect(html).toMatch(
      /<h1>Estamos para ayudarte<span class="accent-dot">\.<\/span><\/h1>/,
    );
    expect(siteContact.general).toBe("contact@mappindo.com");
    expect(siteContact.support).toBe("contact@mappindo.com");
    expect(html).toContain(`mailto:${siteContact.general}`);
    expect(html.match(/mailto:contact@mappindo.com/g)).toHaveLength(2);
    expect(html).not.toContain("support@mappindo.com");
    expect(html).toContain("SOPORTE · PRIVACIDAD · PQR");
    expect(html).toContain("Si tienes una pregunta sobre Mappindo");
    expect(html).toContain("Escríbenos");
    for (const field of ["name", "email", "reason", "message"])
      expect(html).toContain(`name="${field}"`);
    expect(html).toContain("Enviar mensaje");
    expect(html.match(/<form\b/g)).toHaveLength(1);
    expect(html).toContain('role="combobox"');
    expect(html).toContain('class="mappindo-select-trigger"');
    expect(html).toContain('aria-required="true"');
    expect(html).toContain('minLength="10"');
    expect(html).toContain('maxLength="4000"');
    expect(html).not.toContain('href="tel:');
    expect(html).toContain('class="contact-inner wrap"');
    expect(html).not.toContain("contact-stage");
  });
});
