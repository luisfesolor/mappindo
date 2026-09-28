import { expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/modules/auth/authorization", () => ({ admin: async () => ({ id: "admin" }) }));
const mock = vi.hoisted(() => ({ actions: [] as unknown[] }));
vi.mock("@/lib/db", () => ({ db: () => ({
  adminAction: { findMany: async () => mock.actions },
  user: { findMany: async () => [] }, tour: { findMany: async () => [] },
  providerVerification: { findMany: async () => [] }, verificationDocument: { findMany: async () => [] },
  tourCategory: { findMany: async () => [{ id: "culture", name: "Cultura e historia" }] },
  operatingCity: { findMany: async () => [{ id: "bogota", name: "Bogotá" }] },
}) }));
import { AdminOperations } from "@/components/admin-operations";
import { AdminCatalog } from "@/components/admin-catalog";
import { AdminActivity } from "@/components/admin-activity";
import { ProviderForm } from "@/components/provider-form";

it("uses Admin panels for operation and catalog controls", () => {
  const settings = renderToStaticMarkup(<AdminOperations initial={{
    registrationsEnabled: true, providerPublishingEnabled: true, bookingsEnabled: true,
    localHostOnboardingEnabled: false, professionalGuideOnboardingEnabled: true,
  }} />);
  expect(settings).toContain("panel stack");
  expect(settings).toContain("Nuevos registros");
  expect(settings).toContain("Publicación de planes");
  expect(settings).toContain("Nuevas reservas");
  expect(settings).toContain("Nuevas altas de creadores");
  expect(settings).toContain("PAUSADO");
  expect(settings).toContain("Guardar configuración");
  const catalog = renderToStaticMarkup(<AdminCatalog categories={[{ id: "culture", name: "Cultura e historia", active: true, sortOrder: 10 }]} cities={[{ id: "bogota", name: "Bogotá", active: false, sortOrder: 10 }]} />);
  expect(catalog).toContain("Categorías");
  expect(catalog).toContain("Ciudades");
  expect(catalog).toContain("Subir");
  expect(catalog).toContain("Bajar");
});

it("offers only enabled provider types on a new profile", () => {
  const html = renderToStaticMarkup(<ProviderForm availableTypes={["PROFESSIONAL_GUIDE"]} />);
  expect(html).toContain("Guía profesional");
  expect(html).not.toContain("Anfitrión local");
});

it("renders human names for all new administrative actions", async () => {
  const now = new Date();
  mock.actions = [
    ["PLATFORM_OPERATION_UPDATED", "platform"], ["PROVIDER_ONBOARDING_UPDATED", "platform"],
    ["CATEGORY_STATE_UPDATED", "culture"], ["CATEGORY_ORDER_UPDATED", "culture"],
    ["CITY_STATE_UPDATED", "bogota"], ["CITY_ORDER_UPDATED", "bogota"],
  ].map(([action, targetId], i) => ({ id: String(i), action, targetId, note: "technical", actor: { name: "Admin" }, createdAt: now }));
  const html = renderToStaticMarkup(await AdminActivity({}));
  for (const copy of ["actualizó los controles de operación", "actualizó las nuevas altas", "cambió el estado de la categoría", "cambió el orden de la categoría", "cambió el estado de la ciudad", "cambió el orden de la ciudad"])
    expect(html).toContain(copy);
  expect(html).not.toContain("technical");
});
