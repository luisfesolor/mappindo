import { expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { paymentCollectionState } from "@/modules/payments/collection-state";
import { adminTheme } from "@/modules/admin/theme";
import { AdminTheme, AdminThemeToggle } from "@/components/admin-theme";
import { CancelBooking } from "@/components/cancel-booking";
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh: vi.fn() }) }));
it("defaults payment collection OFF", () =>
  expect(paymentCollectionState()).toEqual({
    onlinePaymentsEnabled: false,
    paymentIntegrationReady: false,
    onlinePaymentsActive: false,
  }));
it("fails closed even when admin enables collection", () =>
  expect(paymentCollectionState(true).onlinePaymentsActive).toBe(false));
it.each(["dark", "light"] as const)(
  "renders the server-selected %s theme without hydration changes",
  (theme) => {
    expect(adminTheme(theme)).toBe(theme);
    const html = renderToStaticMarkup(
      <AdminTheme initial={theme}>
        <AdminThemeToggle />
      </AdminTheme>,
    );
    expect(html).toContain(`data-admin-theme="${theme}"`);
    expect(html).toContain("Cambiar tema del Admin");
  },
);
it("uses the system fallback for an invalid preference", () =>
  expect(adminTheme("other")).toBeUndefined());
it("cancellation requires an explicit dialog and never promises a refund", () => {
  const html = renderToStaticMarkup(
    createElement(CancelBooking, { id: "booking", name: "Plan de prueba" }),
  );
  expect(html).toContain("<dialog");
  expect(html).toContain("Conservar reserva");
  expect(html).toContain("Cancelar reserva");
  expect(html).not.toContain("reembolso");
});
