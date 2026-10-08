import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { FeaturedPlans, startFeaturedAutoplay, featuredSwipeDirection } from "@/components/featured-plans";
vi.mock("@/components/create-plan-entry", () => ({
  useCreatePlanEntry: () => ({ open: vi.fn(), pending: false }),
}));
const plans = Array.from({length:4},(_,i)=>({id:String(i),name:"Plan "+i,host:"Ana",city:"Bogotá",href:"/experiences/bogota/plan-"+i}));
it("uses at most three real links and keeps inactive slides inert",()=>{
 const html=renderToStaticMarkup(createElement(FeaturedPlans,{plans}));
 expect(html).toContain('href="/experiences/bogota/plan-0"');
 expect(html).toContain('href="/experiences/bogota/plan-2"');
 expect(html).not.toContain('plan-3');
 expect(html.match(/inert=""/g)).toHaveLength(2);
 expect(html).not.toContain("<button");
 expect(html).toContain('tabindex="0"');
});
it("handles zero, one and two plans without requiring images",()=>{
 vi.unstubAllGlobals();
 const empty = renderToStaticMarkup(createElement(FeaturedPlans,{plans:[]}));
 expect(empty).toContain('featured-shell featured-static');
 expect(empty).not.toContain('featured-ambient');
 expect(empty).toContain('class="featured-atmosphere"');
 expect(empty).toContain('/_next/image?url=%2Ftravel%2Fcartagena.webp');
 expect(empty).toContain('type="button"');
 expect(empty).toContain('Crear un plan');
 expect(empty).toMatch(/class="[^"]*primary-action[^"]*create-plan-cta[^"]*"/);
 expect(empty).toContain('Crea un plan<span class="featured-title-dot">.</span>');
 expect(empty).not.toContain('tabindex="0"');
 expect(empty).toContain('<button');
 const single=renderToStaticMarkup(createElement(FeaturedPlans,{plans:plans.slice(0,1)}));
 expect(single).toContain("Conoce este plan"); expect(single).not.toContain("Pausar presentación");
 expect(renderToStaticMarkup(createElement(FeaturedPlans,{plans:plans.slice(0,2)}))).toContain("2 de 2");
});
let media: {matches:boolean;addEventListener:ReturnType<typeof vi.fn>;removeEventListener:ReturnType<typeof vi.fn>};
let page: {hidden:boolean;addEventListener:ReturnType<typeof vi.fn>;removeEventListener:ReturnType<typeof vi.fn>};
beforeEach(()=>{
 vi.useFakeTimers();
 media={matches:false,addEventListener:vi.fn(),removeEventListener:vi.fn()};
 page={hidden:false,addEventListener:vi.fn(),removeEventListener:vi.fn()};
 vi.stubGlobal("window",{matchMedia:()=>media}); vi.stubGlobal("document",page);
});
afterEach(()=>{vi.useRealTimers();vi.unstubAllGlobals();});
it("advances every six seconds and cleans up timers and listeners",()=>{
 const advance=vi.fn();const stop=startFeaturedAutoplay(3,advance);
 vi.advanceTimersByTime(12000); expect(advance).toHaveBeenCalledTimes(2);
 stop?.();vi.advanceTimersByTime(6000);expect(advance).toHaveBeenCalledTimes(2);
 expect(page.removeEventListener).toHaveBeenCalled(); expect(media.removeEventListener).toHaveBeenCalled();
});
it("respects reduced motion and page visibility changes",()=>{
 const advance=vi.fn();media.matches=true;const stop=startFeaturedAutoplay(3,advance);
 vi.advanceTimersByTime(6000);expect(advance).not.toHaveBeenCalled();
 media.matches=false;media.addEventListener.mock.calls[0][1]();vi.advanceTimersByTime(6000);expect(advance).toHaveBeenCalledOnce();
 page.hidden=true;page.addEventListener.mock.calls[0][1]();vi.advanceTimersByTime(6000);expect(advance).toHaveBeenCalledOnce(); stop?.();
});

it("requires an intentional horizontal gesture and supports both directions", () => {
  expect(featuredSwipeDirection(-60, 4)).toBe(1);
  expect(featuredSwipeDirection(60, 4)).toBe(-1);
  expect(featuredSwipeDirection(49, 0)).toBe(0);
  expect(featuredSwipeDirection(60, 90)).toBe(0);
  expect(featuredSwipeDirection(0, 120)).toBe(0);
});
it("preserves internal cover treatment without exterior glow or visible controls", () => {
  vi.unstubAllGlobals();
  const html = renderToStaticMarkup(createElement(FeaturedPlans, { plans: plans.slice(0, 2).map((plan, i) => ({ ...plan, image: "/covers/real-" + i + ".jpg" })) }));
  expect(html).not.toContain("featured-ambient");
  expect(html.match(/class="featured-atmosphere/g)).toHaveLength(2);
  expect(html).toContain("src=\"/covers/real-0.jpg\"");
  expect(html).toContain("src=\"/covers/real-1.jpg\"");
  expect(html).not.toContain("<button");
});

it("adds a single brand accent period without changing the plan title", () => {
  const html = renderToStaticMarkup(createElement(FeaturedPlans, { plans: [{ ...plans[0], name: "Birras e historias." }] }));
  expect(html).toMatch(/<h2>Birras e historias<span class="featured-title-dot">\.<\/span><\/h2>/);
});

it("uses plan and creation icons instead of decorative external-link arrows", () => {
  vi.unstubAllGlobals();
  const plan = renderToStaticMarkup(createElement(FeaturedPlans, {plans: plans.slice(0,1)}));
  const promo = renderToStaticMarkup(createElement(FeaturedPlans, {plans: []}));
  expect(plan).toContain('lucide-arrow-right');
  expect(promo).toContain('lucide-plus');
  expect(plan + promo).not.toContain('lucide-arrow-up-right');
});
