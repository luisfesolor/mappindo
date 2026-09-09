import { expect, it } from "vitest";
import { approximateDuration } from "@/modules/tours/format";
it("separates approximate duration from capacity", () => {
  expect(approximateDuration(180)).toBe("3 horas aprox.");
  expect(approximateDuration(150)).toBe("2,5 horas aprox.");
  expect(approximateDuration(60)).toBe("1 hora aprox.");
  expect(approximateDuration(30)).toBe("30 min aprox.");
});
