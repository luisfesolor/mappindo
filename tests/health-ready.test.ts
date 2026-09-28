import { afterEach, expect, it, vi } from "vitest";

const mocked = vi.hoisted(() => ({ queryRaw: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: () => ({ $queryRaw: mocked.queryRaw }) }));

import { GET as health } from "@/app/api/health/route";
import { GET as ready } from "@/app/api/ready/route";

afterEach(() => mocked.queryRaw.mockReset());

it("keeps health independent from PostgreSQL", async () => {
  mocked.queryRaw.mockRejectedValue(new Error("database connection detail"));
  const response = health();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ok" });
  expect(mocked.queryRaw).not.toHaveBeenCalled();
});

it("reports readiness only when PostgreSQL responds", async () => {
  mocked.queryRaw.mockResolvedValueOnce([{ value: 1 }]);
  const response = await ready();
  expect(response.status).toBe(200);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.json()).toEqual({ status: "ready" });
  expect(mocked.queryRaw).toHaveBeenCalledOnce();
});

it("returns a redacted 503 when PostgreSQL is unavailable", async () => {
  mocked.queryRaw.mockRejectedValueOnce(new Error("database connection detail"));
  const response = await ready();
  expect(response.status).toBe(503);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  const body = await response.text();
  expect(JSON.parse(body)).toEqual({ status: "unavailable" });
  expect(body).not.toContain("database connection detail");
});
