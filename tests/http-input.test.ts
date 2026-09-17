import { expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { jsonInput } from "@/lib/http";
it("accepts normal JSON and rejects invalid format", async () => {
  const request = (body: string, type = "application/json") => new Request("http://localhost", { method: "POST", headers: { "Content-Type": type }, body });
  expect(await jsonInput(request('{"name":"Bogotá"}'))).toEqual({ name: "Bogotá" });
  await expect(jsonInput(request("{"))).rejects.toMatchObject({ status: 400 });
  await expect(jsonInput(request("{}", "text/plain"))).rejects.toMatchObject({ status: 415 });
});
it("rejects oversized streamed JSON before consuming the entire body", async () => {
  const cancel = vi.fn(); let pulls = 0;
  const body = new ReadableStream<Uint8Array>({ pull(controller) { pulls++; controller.enqueue(new Uint8Array(64001)); }, cancel });
  const req = new Request("http://localhost", { method: "POST", headers: { "Content-Type": "application/json" }, body, duplex: "half" } as RequestInit);
  await expect(jsonInput(req)).rejects.toMatchObject({ status: 413 });
  expect(cancel).toHaveBeenCalledOnce(); expect(pulls).toBeLessThanOrEqual(3);
});
it("rejects known oversized bodies before reading", async () => {
  await expect(jsonInput(new Request("http://localhost", { method: "POST", headers: { "Content-Type": "application/json", "Content-Length": "200000" }, body: "{}" }))).rejects.toMatchObject({ status: 413 });
});
