import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) =>
    createElement("img", { src, alt }),
}));
import { CoverPicker } from "@/components/cover-picker";

const customUrl = "https://example.test/my-cover.webp";
function render(mode: string, url = customUrl) {
  return renderToStaticMarkup(
    createElement(CoverPicker, {
      selected: "cartagena",
      mode,
      url: mode === "CUSTOM" ? url : "/profile-covers/cartagena.png",
      customUrl: url,
      embedded: true,
    }),
  );
}

it("shows an existing own cover next to presets without asking to save the current preset", () => {
  const markup = render("PRESET");
  expect(markup).toContain('aria-label="Seleccionar Tu portada"');
  expect(markup).toContain(`src="${customUrl}"`);
  expect(markup).toMatch(/aria-pressed="false" aria-label="Seleccionar Tu portada"/);
  expect(markup).toContain("Tu portada");
  expect(markup).toContain("Portadas Mappindo");
  expect(markup).not.toContain("Elige tu portada");
  expect(markup).not.toContain("Guardar portada");
});

it("opens the active own cover selected with replacement and deletion available", () => {
  const markup = render("CUSTOM");
  expect(markup).toContain('aria-label="Seleccionar Tu portada"');
  expect(markup).toContain(`src="${customUrl}"`);
  expect(markup).toMatch(/aria-pressed="true" aria-label="Seleccionar Tu portada"/);
  expect(markup).toContain("Reemplazar portada");
  expect(markup).toContain("Eliminar foto");
  expect(markup).not.toContain("Guardar portada");
});

it("does not offer a missing custom cover", () => {
  const markup = render("PRESET", "");
  expect(markup).not.toContain("Tu portada");
  expect(markup).not.toContain("Eliminar foto");
});
