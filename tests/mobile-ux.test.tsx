import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));
import { ProviderForm } from "@/components/provider-form";
import { PasswordField } from "@/components/password-field";
import { Language } from "@/components/languages";

it("existing profile type is submitted unchanged as information rather than a disabled selector", () => {
  const html = renderToStaticMarkup(
    <ProviderForm
      initial={{
        displayName: "Ana",
        city: "Bogotá",
        bio: "",
        type: "LOCAL_HOST",
        languages: ["es"],
      }}
    />,
  );
  expect(html).toContain('type="hidden" name="type" value="LOCAL_HOST"');
  expect(html).not.toMatch(/<select[^>]*name="type"/);
  expect(html).toContain("solicita una revisión");
  expect(html).toContain("Anfitrión local");
});
it("new profiles still offer their initial type selection", () => {
  expect(renderToStaticMarkup(<ProviderForm />)).toMatch(
    /<select[^>]*name="type"/,
  );
});
it("password toggle is a labelled non-submit control associated with the input", () => {
  const html = renderToStaticMarkup(
    <PasswordField name="password" label="Contraseña" login />,
  );
  expect(html).toContain('type="password"');
  expect(html).toContain('type="button"');
  expect(html).toContain('aria-controls="password"');
  expect(html).toContain('aria-label="Mostrar contraseña"');
  expect(html).toContain('autoComplete="current-password"');
});
it("creation selectors can show full language names while compact metadata keeps codes", () => {
  expect(renderToStaticMarkup(<Language code="es" fullName />)).toContain(
    ">Español</span>",
  );
  expect(renderToStaticMarkup(<Language code="es" />)).toContain(">ES</span>");
});
