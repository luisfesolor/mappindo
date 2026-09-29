import { expect, it, vi } from "vitest";
import { scrollCategoryWheel } from "@/components/category-strip";
import { PartyPopper } from "lucide-react";
import { categoryIcons } from "@/modules/tours/category-icons";
import { categoryIds, categoryLabel, categoryLabels } from "@/modules/tours/categories";

it("keeps category IDs while sharing current labels and the nightlife icon", () => {
  expect(categoryIds).toEqual(["culture", "food", "nightlife", "nature", "art", "coffee"]);
  expect(categoryIds.map(id => categoryLabels[id])).toEqual([
    "Cultura e historia", "Gastronomía", "Vida nocturna",
    "Naturaleza y aire libre", "Arte y creatividad", "Café",
  ]);
  expect(categoryLabel("nightlife", "Cerveza y noche")).toBe("Vida nocturna");
  expect(categoryIcons.nightlife).toBe(PartyPopper);
});
function run(left = 0, width = 400, event: Partial<WheelEvent> = {}) {
  const element = {
    scrollLeft: left,
    clientWidth: width,
    scrollWidth: 800,
    scrollTo: vi.fn(),
  };
  const wheel = {
    deltaX: 0,
    deltaY: 100,
    deltaMode: 0,
    ctrlKey: false,
    shiftKey: false,
    preventDefault: vi.fn(),
    ...event,
  };
  scrollCategoryWheel(element as unknown as HTMLElement, wheel as WheelEvent);
  return { element, wheel };
}
it("moves overflowing categories using the vertical mouse wheel", () => {
  const { element, wheel } = run();
  expect(wheel.preventDefault).toHaveBeenCalledOnce();
  expect(element.scrollTo).toHaveBeenCalledWith({
    left: 100,
    behavior: "instant",
  });
});
it("reaches the last chip without overshooting", () => {
  const { element } = run(350);
  expect(element.scrollTo).toHaveBeenCalledWith({
    left: 400,
    behavior: "instant",
  });
});
it("releases page scrolling at either edge and when all chips fit", () => {
  for (const result of [run(400), run(0, 400, { deltaY: -100 }), run(0, 800)])
    expect(result.wheel.preventDefault).not.toHaveBeenCalled();
});
it("keeps trackpad horizontal gestures and zoom native", () => {
  for (const event of [{ deltaX: 20 }, { ctrlKey: true }, { shiftKey: true }])
    expect(run(0, 400, event).wheel.preventDefault).not.toHaveBeenCalled();
});
it("normalizes wheel lines and supports reverse scrolling", () => {
  expect(
    run(100, 400, { deltaY: -2, deltaMode: 1 }).element.scrollTo,
  ).toHaveBeenCalledWith({ left: 68, behavior: "instant" });
});
