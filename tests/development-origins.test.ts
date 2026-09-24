import { afterEach, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import {
  developmentOrigins,
  trustedAppOrigins,
} from "@/lib/development-origins";
import { mutationOrigin } from "@/lib/http";
afterEach(() => vi.unstubAllEnvs());
it("allows only explicit LAN origins in development and test", () => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
  vi.stubEnv(
    "MAPPINDO_DEV_ORIGINS",
    " http://192.168.2.16:3000, http://192.168.2.16:3000 ",
  );
  expect(trustedAppOrigins()).toEqual([
    "http://localhost:3000",
    "http://192.168.2.16:3000",
  ]);
  expect(() =>
    mutationOrigin(
      new Request("http://localhost/api", {
        headers: { origin: "http://192.168.2.16:3000" },
      }),
    ),
  ).not.toThrow();
  for (const origin of [
    "http://192.168.2.17:3000",
    "http://192.168.2.16:4000",
    "null",
    "",
  ]) {
    expect(() =>
      mutationOrigin(
        new Request("http://localhost/api", { headers: { origin } }),
      ),
    ).toThrow("Origen no permitido");
  }
  expect(developmentOrigins("test", "http://localhost:3001")).toEqual([
    "http://localhost:3001",
  ]);
});
it("keeps production strict even when development origins are configured", () => {
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("APP_ORIGIN", "https://mappindo.test");
  vi.stubEnv("MAPPINDO_DEV_ORIGINS", "http://192.168.2.16:3000");
  expect(trustedAppOrigins()).toEqual(["https://mappindo.test"]);
  expect(() =>
    mutationOrigin(
      new Request("https://mappindo.test/api", {
        headers: { origin: "http://192.168.2.16:3000" },
      }),
    ),
  ).toThrow();
});
it.each([
  "http://*.test",
  "https://example.test/path",
  "https://user:pass@example.test",
  "https://example.test?x=1",
  "file:///tmp",
  "not a URL",
])("rejects unsafe development origin %s", (value) => {
  expect(() => developmentOrigins("development", value)).toThrow();
});
