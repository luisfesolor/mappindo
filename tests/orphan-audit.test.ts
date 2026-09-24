import { describe, expect, it } from "vitest";
import { unreferencedFinalizedKeys } from "@/modules/storage/orphan-audit";

describe("finalized upload orphan detector", () => {
  const cutoff = new Date("2026-09-16T00:00:00Z");
  const old = new Date("2026-09-01T00:00:00Z");
  const recent = new Date("2026-09-22T00:00:00Z");

  it("reports only old finalized keys without a live reference", () => {
    expect(
      unreferencedFinalizedKeys(
        [
          { objectKey: "tours/unused.webp", completedAt: old },
          { objectKey: "avatars/preserved.webp", completedAt: old },
          { objectKey: "verification/live.pdf", completedAt: old },
          { objectKey: "covers/recent.webp", completedAt: recent },
          { objectKey: "tours/in-progress.webp", completedAt: null },
          { objectKey: null, completedAt: old },
          { objectKey: "tours/at-boundary.webp", completedAt: cutoff },
        ],
        new Set(["avatars/preserved.webp", "verification/live.pdf"]),
        cutoff,
      ),
    ).toEqual(["tours/unused.webp"]);
  });
});
