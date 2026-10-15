import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
vi.mock("@/components/create-plan-entry", () => ({
  useCreatePlanEntry: () => ({ open: vi.fn(), pending: false }),
}));
vi.mock("server-only", () => ({}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("@/modules/auth/client", () => ({ authClient: {} }));
vi.mock("@/modules/auth/account-settings", () => ({ hasLocalPassword: async () => true }));
vi.mock("@/components/provider-form", () => ({
  ProviderForm: () => createElement("form", { "aria-label": "Editar datos" }),
}));
vi.mock("@/components/avatar-picker", () => ({ AvatarPicker: () => null }));
vi.mock("@/components/cover-picker", () => ({ CoverPicker: () => null }));
vi.mock("@/modules/storage/s3", () => ({
  publicImage: (key: string) => "/" + key,
}));
vi.mock("@/modules/tours/presentation", () => ({
  profileCover: () => "/cover.svg",
  providerPhoto: () => "/avatar.svg",
  tourPhoto: () => "",
}));
const mock = vi.hoisted(() => ({ providerPage: vi.fn(), verificationRows: [{ kind: "IDENTITY", status: "APPROVED", documents: [] }] as { kind: string; status: string; documents: never[] }[] }));
vi.mock("@/modules/auth/page-access", () => ({
  providerPage: mock.providerPage,
}));
vi.mock("@/lib/db", () => ({
  db: () => ({
    tour: { findMany: async () => [] },
    providerVerification: {
      findMany: async () => mock.verificationRows,
    },
  }),
}));
import Provider from "@/app/provider/page";
import { ProfilePresentation } from "@/components/profile-presentation";
const provider = {
  id: "provider",
  displayName: "Ana",
  city: "Bogotá",
  bio: "Caminemos por mi ciudad",
  languages: ["es"],
  type: "PROFESSIONAL_GUIDE",
};
const publicProps = {
  p: provider,
  cover: "/cover.svg",
  photo: "/avatar.svg",
  presetId: "avatar_01",
  roles: [{ role: "ADMIN" }],
  publicType: "LOCAL_HOST" as const,
  verified: true,
};
it("only an unverified owner gets the direct verification link", () => {
  const href = "/provider?edit=1#verification";
  const render = (verified: boolean, verificationHref?: string) =>
    renderToStaticMarkup(createElement(ProfilePresentation, {
      ...publicProps, verified, verificationHref,
    }));
  expect(render(false, href)).toContain(`href="${href}"`);
  expect(render(true, href)).not.toContain(`href="${href}"`);
  expect(render(false)).not.toContain("identity-action");
});
it("public presentation includes relevant data but no private controls", () => {
  const html = renderToStaticMarkup(
    createElement(ProfilePresentation, publicProps),
  );
  for (const text of [
    "Ana",
    "Bogotá",
    "Caminemos por mi ciudad",
    "Español",
    "Staff Mappindo",
    "Anfitrión local",
    "Identidad",
  ])
    expect(html).toContain(text);
  expect(html).not.toContain("Editar perfil");
  expect(html).not.toContain("<form");
});
it.each([true, false])(
  "owner presentation retains public information, ADMIN=%s",
  async (admin) => {
    mock.providerPage.mockResolvedValue({
      id: "owner",
      provider,
      roles: [{ role: admin ? "ADMIN" : "PROVIDER" }],
      avatarPresetId: "avatar_01",
      avatarMode: "PRESET",
      coverPresetId: "cartagena",
      coverMode: "PRESET",
    });
    const html = renderToStaticMarkup(
      await Provider({ searchParams: Promise.resolve({}) }),
    );
    for (const text of [
      "Ana",
      "Bogotá",
      "Caminemos por mi ciudad",
      "Español",
      "Guía profesional",
      "Editar perfil",
      "Tus planes",
    ])
      expect(html).toContain(text);
    expect(html.includes("Staff Mappindo")).toBe(admin);
    expect(html).not.toContain("Editar datos");
    expect(html).toContain('href="/provider?edit=1#account"');
    expect(html).toContain('id="tours"');
  },
);
it("editing remains gated by the authenticated provider and explicit edit mode", async () => {
  mock.providerPage.mockResolvedValue({
    id: "owner",
    provider,
    roles: [],
    avatarPresetId: "avatar_01",
    avatarMode: "PRESET",
  });
  const html = renderToStaticMarkup(
    await Provider({ searchParams: Promise.resolve({ edit: "1" }) }),
  );
  expect(html).toContain("Editar datos");
  expect(html).toContain("Ver mi perfil");
  expect(html).toContain('id="account"');
  expect(html).toContain('value="Ana"');
  expect(html).toContain('id="profile"');
  expect(html).toContain('id="verification"');
  mock.providerPage.mockRejectedValue(new Error("Access denied"));
  await expect(
    Provider({ searchParams: Promise.resolve({ edit: "1" }) }),
  ).rejects.toThrow("Access denied");
});
it.each([
  ["LOCAL_HOST", ["IDENTITY"], false],
  ["PROFESSIONAL_GUIDE", ["IDENTITY", "PROFESSIONAL"], true],
] as const)("empty provider state has concise copy for %s", async (type, kinds, professional) => {
  mock.verificationRows = kinds.map((kind) => ({ kind, status: "NOT_STARTED", documents: [] }));
  mock.providerPage.mockResolvedValue({
    id: "owner",
    provider: { ...provider, type },
    roles: [{ role: "PROVIDER" }],
    avatarPresetId: "avatar_01",
    avatarMode: "PRESET",
  });
  const html = renderToStaticMarkup(await Provider({ searchParams: Promise.resolve({}) }));
  const empty = html.match(/<div class="panel provider-plans-empty">([\s\S]*?)<\/div>/)?.[1] ?? "";
  expect(empty).toContain("Aún no tienes planes publicados.");
  expect(empty).toContain("Puedes crear tu primer borrador cuando quieras.");
  expect(empty).toContain("Para publicar, primero verificaremos tu identidad.");
  expect(empty).not.toContain("acreditación profesional");
  expect(html).not.toContain("También verificaremos tu acreditación profesional antes de publicar");
  expect(html.includes("Acreditación profesional pendiente")).toBe(professional);
  expect(empty).not.toContain(";");
});

it.each([
  ["PRESET", null, false],
  ["PRESET", "public/stored-photo.webp", false],
  ["CUSTOM", null, false],
  ["CUSTOM", "public/saved-photo.webp", true],
])("own photo step uses persisted mode and key: %s %s", async (avatarMode, photoKey, complete) => {
  mock.verificationRows = [{ kind: "IDENTITY", status: "APPROVED", documents: [] }];
  mock.providerPage.mockResolvedValue({
    id: "owner", name: "Ana", provider: { ...provider, type: "LOCAL_HOST" },
    roles: [{ role: "PROVIDER" }], avatarPresetId: "avatar_01", avatarMode, photoKey,
  });
  const html = renderToStaticMarkup(await Provider({ searchParams: Promise.resolve({ edit: "1" }) }));
  const item = html.match(/<li>[\s\S]*?<\/li>/g)?.find(row => row.includes("Agregar foto"));
  expect(item).toBeTruthy();
  expect(item).toContain(`aria-label="${complete ? "Completado" : "Pendiente"}"`);
  expect(html.includes('href="#profile-avatar">Agregar foto')).toBe(!complete);
  expect(html).not.toContain("Acreditación profesional");
  expect(html).toContain("Cambiar contraseña");
});
