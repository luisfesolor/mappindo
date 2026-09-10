import { expect, it } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StaffBadge } from "@/components/staff-badge";
it.each([[], [{ role: "USER" }], [{ role: "PROVIDER" }]])(
  "omits Staff for non-admin roles %j",
  (...roles) => {
    expect(
      renderToStaticMarkup(
        createElement(StaffBadge, { roles: roles as { role: string }[] }),
      ),
    ).toBe("");
  },
);
it("shows Staff for the actual ADMIN role", () => {
  expect(
    renderToStaticMarkup(
      createElement(StaffBadge, {
        roles: [{ role: "USER" }, { role: "ADMIN" }],
      }),
    ),
  ).toContain("Staff Mappindo");
});
