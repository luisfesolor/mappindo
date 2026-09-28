import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { MappindoSelect } from "@/components/mappindo-select";
import { ContactForm } from "@/components/contact-form";

describe("Mappindo Select", () => {
  it("links its label, name, required and error to the interactive trigger", () => {
    const html = renderToStaticMarkup(<MappindoSelect label="Motivo" name="reason" required error="Elige un motivo" options={[{ value: "SUPPORT", label: "Soporte" }]} />);
    expect(html).toContain("Motivo</label>");
    expect(html).toContain('role="combobox"');
    expect(html).toContain('aria-required="true"');
    expect(html).toContain('aria-invalid="true"');
    expect(html).toContain('name="reason"');
    expect(html).toContain("Elige un motivo");
  });

  it("renders a disabled trigger and the contact reason as a custom select", () => {
    const disabled = renderToStaticMarkup(<MappindoSelect label="Estado" disabled options={[{ value: "A", label: "Activo" }]} />);
    expect(disabled).toContain('data-disabled=""');
    const contact = renderToStaticMarkup(<ContactForm />);
    expect(contact).toContain('role="combobox"');
    expect(contact).toContain('name="reason"');
    expect(contact).toContain("Selecciona un motivo");
    expect(contact).not.toContain("<select name=\"reason\"");
  });
});
