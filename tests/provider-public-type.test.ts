import { expect, it } from "vitest";
import { publicProviderType } from "@/modules/providers/public-type";
it.each(["NOT_STARTED", "PENDING", "REJECTED", "APPROVED"])(
  "professional %s keeps a public presentation without mutating the stored type",
  (status) => {
    const provider = {
      type: "PROFESSIONAL_GUIDE",
      verifications: [
        { kind: "IDENTITY", status: "APPROVED" },
        { kind: "PROFESSIONAL", status },
      ],
    };
    expect(publicProviderType(provider)).toBe(
      status === "APPROVED" ? "PROFESSIONAL_GUIDE" : "LOCAL_HOST",
    );
    expect(provider.type).toBe("PROFESSIONAL_GUIDE");
    expect(provider.verifications[1].status).toBe(status);
  },
);
it("presents a local host as local even if an old professional approval exists", () => {
  expect(
    publicProviderType({
      type: "LOCAL_HOST",
      verifications: [
        { kind: "IDENTITY", status: "APPROVED" },
        { kind: "PROFESSIONAL", status: "APPROVED" },
      ],
    }),
  ).toBe("LOCAL_HOST");
});
it("treats a missing professional verification as local presentation", () => {
  expect(
    publicProviderType({
      type: "PROFESSIONAL_GUIDE",
      verifications: [{ kind: "IDENTITY", status: "APPROVED" }],
    }),
  ).toBe("LOCAL_HOST");
});
