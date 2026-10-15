import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/modules/auth/client", () => ({ authClient: {} }));
import { AccountSettings } from "@/components/account-settings";
import { AccountSettingsDialog } from "@/components/account-settings-dialog";
import { ProviderForm } from "@/components/provider-form";

it("keeps public name required for enrollment and omits it entirely from profile edits", () => {
  const enrollment = renderToStaticMarkup(<ProviderForm />);
  expect(enrollment).toMatch(/<input(?=[^>]*name="displayName")(?=[^>]*required)[^>]*>/);
  const edit = renderToStaticMarkup(<ProviderForm initial={{ displayName: "Nombre vigente", city: "Bogotá", bio: "", type: "LOCAL_HOST", languages: ["es"] }} />);
  expect(edit).not.toContain('name="displayName"');
  expect(edit).toContain('name="city"');
  expect(edit).toContain('name="languages"');
});

it("shows only the chosen maintenance form in compact account mode", () => {
  const name = renderToStaticMarkup(<AccountSettings name="Persona QA" hasPassword section="name" />);
  expect(name).toContain('aria-label="Editar nombre de la cuenta"');
  expect(name).toContain("Nombre público");
  expect(name).not.toContain("Nombre de tu cuenta");
  expect(name).not.toContain('aria-label="Cambiar contraseña"');
  expect(name).toMatch(/class="button secondary"[^>]*>Guardar nombre/);
  const password = renderToStaticMarkup(<AccountSettings name="Persona QA" hasPassword section="password" />);
  expect(password).not.toContain('aria-label="Editar nombre de la cuenta"');
  expect(password).toContain('aria-label="Cambiar contraseña"');
  expect(password).toContain('autoComplete="current-password"');
  expect(password).toMatch(/class="button secondary"[^>]*>Cambiar contraseña/);
});
it("retains both boxed forms and the distinct public-name explanation for providers", () => {
  const html = renderToStaticMarkup(<AccountSettings name="Persona QA" hasPassword provider />);
  expect(html).toContain("stack panel account-details-form");
  expect(html).toContain("stack panel account-password-form");
  expect(html).toContain("Así aparecerá tu nombre en tu perfil y en tus planes de Mappindo.");
  expect(html).toContain('id="account"');
  expect(html).not.toContain("primary-action");
});
it("keeps tourist account forms out of the page until its accessible modal opens", () => {
  const html = renderToStaticMarkup(<AccountSettingsDialog name="Persona QA" hasPassword />);
  expect(html).toContain('aria-haspopup="dialog"');
  expect(html).toContain("account-settings-dialog");
  expect(html).toContain("Cerrar edición de cuenta");
  expect(html).not.toContain('name="currentPassword"');
  expect(html).not.toContain('name="name"');
});
it("renders the retained unsaved name instead of overwriting it with server props", () => {
  const html = renderToStaticMarkup(<AccountSettings name="Persona QA" nameDraft="Cambio pendiente QA" hasPassword section="name" />);
  expect(html).toContain('value="Cambio pendiente QA"');
  expect(html).not.toContain('value="Persona QA"');
});
