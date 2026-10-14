import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) =>
    createElement("img", { src, alt }),
}));
import { AvatarPicker } from "@/components/avatar-picker";
import { Upload } from "@/components/upload";

const photoUrl = "https://example.test/my-photo.webp";
it("offers the saved own photo alongside presets without a useless save action", () => {
  const preset = renderToStaticMarkup(
    createElement(AvatarPicker, {
      selected: "avatar_01",
      mode: "PRESET",
      photoUrl,
    }),
  );
  expect(preset).toContain("Subir mi foto");
  expect(preset).toContain("Elegir avatar");
  expect(preset).toContain('aria-label="Seleccionar Tu foto"');
  expect(preset).toContain(`src="${photoUrl}"`);
  expect(preset).toContain("Tu foto");
  expect(preset).toMatch(/aria-pressed="false" aria-label="Seleccionar Tu foto"/);
  expect(preset).not.toContain("Confirmar avatar");
  const photoTab = renderToStaticMarkup(
    createElement(Upload, {
      kind: "AVATAR",
      currentUrl: photoUrl,
      existingSelected: false,
    }),
  );
  expect(photoTab).toContain("Tu foto");
  expect(photoTab).toContain("Reemplazar foto");
  expect(photoTab).not.toContain("Confirmar foto");
  const reselected = renderToStaticMarkup(
    createElement(Upload, {
      kind: "AVATAR",
      currentUrl: photoUrl,
      existingSelected: true,
      onActivateExisting: async () => {},
    }),
  );
  expect(reselected).toContain("Confirmar foto");
  const ownPhoto = renderToStaticMarkup(
    createElement(AvatarPicker, {
      selected: "avatar_01",
      mode: "CUSTOM",
      photoUrl,
    }),
  );
  expect(ownPhoto).toContain("Tu foto");
  expect(ownPhoto).toContain('aria-label="Seleccionar Tu foto"');
  expect(ownPhoto).toContain("Reemplazar foto");
  expect(ownPhoto).toContain("Eliminar foto");
  expect(ownPhoto).not.toContain("Confirmar foto");
  expect(ownPhoto.indexOf("Tu foto")).toBeLessThan(
    ownPhoto.indexOf("Reemplazar foto"),
  );
  expect(ownPhoto.indexOf("Reemplazar foto")).toBeLessThan(
    ownPhoto.indexOf("Eliminar foto"),
  );
});

it("does not offer an old photo or deletion when no own asset exists", () => {
  const markup = renderToStaticMarkup(
    createElement(AvatarPicker, {
      selected: "avatar_01",
      mode: "PRESET",
      photoUrl: "",
    }),
  );
  expect(markup).not.toContain("Eliminar foto");
  expect(markup).not.toContain("Tu foto");
});
