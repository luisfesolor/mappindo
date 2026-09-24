import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
import { publicConsumerKey, trustedAuthHeaders, trustedClientIp } from "@/lib/client-identity";

const proxySecret = "proxy-secret-for-synthetic-tests-123456789";
const hashSecret = "hash-secret-for-synthetic-tests-1234567890";
const headers = (ip?: string, trusted = true) =>
  new Headers({
    ...(ip ? { "x-real-ip": ip } : {}),
    ...(trusted ? { "x-mappindo-proxy-secret": proxySecret } : {}),
    "x-forwarded-for": "198.51.100.200",
    "cf-connecting-ip": "198.51.100.201",
  });

beforeEach(() => {
  vi.stubEnv("MAPPINDO_PROXY_SECRET", proxySecret);
  vi.stubEnv("BETTER_AUTH_SECRET", hashSecret);
});
afterEach(() => vi.unstubAllEnvs());

it("rejects forged forwarding headers and a forged proxy credential", () => {
  const direct = headers("192.0.2.4", false);
  direct.set("x-mappindo-proxy-secret", "forged");
  expect(trustedClientIp(direct)).toBeNull();
  expect(publicConsumerKey(direct)).toBe("untrusted");
  expect(trustedAuthHeaders(direct).get("x-real-ip")).toBe("127.0.0.1");
  expect(trustedAuthHeaders(direct).has("x-forwarded-for")).toBe(false);
  expect(trustedAuthHeaders(direct).has("cf-connecting-ip")).toBe(false);
  expect(trustedAuthHeaders(direct).has("x-mappindo-proxy-secret")).toBe(false);
});

it("uses only the trusted single IP, normalizes IPv6 and hashes the persistent key", () => {
  const a = headers("192.0.2.4");
  const b = headers("192.0.2.5");
  expect(trustedClientIp(a)).toBe("192.0.2.4");
  expect(publicConsumerKey(a)).toMatch(/^ip:[a-f0-9]{64}$/);
  expect(publicConsumerKey(a)).not.toContain("192.0.2.4");
  expect(publicConsumerKey(a)).not.toBe(publicConsumerKey(b));
  expect(publicConsumerKey(headers("2001:db8::1"))).toBe(
    publicConsumerKey(headers("2001:0db8:0:0:0:0:0:1")),
  );
  expect(publicConsumerKey(headers("::ffff:192.0.2.4"))).toBe(publicConsumerKey(a));
});

it("keeps local development stable when the trusted proxy is absent", () => {
  vi.stubEnv("MAPPINDO_PROXY_SECRET", "");
  expect(publicConsumerKey(headers("192.0.2.4"))).toBe("untrusted");
  expect(publicConsumerKey(headers("2001:db8::1"))).toBe("untrusted");
  expect(trustedAuthHeaders(headers()).get("x-real-ip")).toBe("127.0.0.1");
});

it("uses the trusted IP for public endpoints even when a session cookie is present", () => {
  const signedIn = headers("192.0.2.4");
  signedIn.set("cookie", "better-auth.session_token=synthetic-cookie");
  expect(publicConsumerKey(signedIn)).toBe(publicConsumerKey(headers("192.0.2.4")));
  expect(publicConsumerKey(signedIn)).not.toBe(publicConsumerKey(headers("192.0.2.5")));
});

it.each(["", "unknown", "192.0.2.1, 198.51.100.1", "2001:db8::gg"])(
  "does not trust a missing or malformed address: %s",
  (ip) => expect(publicConsumerKey(headers(ip))).toBe("untrusted"),
);
