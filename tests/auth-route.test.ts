import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { DomainError } from "@/lib/errors";

vi.mock("server-only", () => ({}));
const mocked = vi.hoisted(() => ({ handler: vi.fn(), registrationsEnabled: true }));
vi.mock("@/modules/platform/operations", () => ({
  readOperationalSettings: async () => ({ registrationsEnabled: mocked.registrationsEnabled }),
  requireEnabled: (enabled: boolean, message: string) => { if (!enabled) throw new DomainError(message, 503); },
}));
vi.mock("@/modules/auth/auth", () => ({
  auth: () => ({ handler: mocked.handler }),
}));
vi.mock("@/modules/legal/signup", () => ({
  validateSignupLegal: vi.fn(async () => ({ termsId: "terms-test", privacyId: "privacy-test" })),
  signupVersions: { run: (_versions: unknown, callback: () => unknown) => callback() },
}));

import { GET, POST } from "@/app/api/auth/[...all]/route";

const appOrigin = "http://localhost:3000";
const proxySecret = "proxy-secret-for-synthetic-tests-123456789";

function request(
  path: string,
  method: "GET" | "POST",
  body?: object,
  headers: Record<string, string> = {},
) {
  return new Request(`${appOrigin}/api/auth/${path}`, {
    method,
    headers: {
      origin: appOrigin,
      cookie: "test-cookie=synthetic",
      ...(body ? { "content-type": "application/json" } : {}),
      ...headers,
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

// Next's incoming request can be Request-like without carrying the native
// Request constructor's private state. The old new Request(request) throws.
function requestLike(input: Request): Request {
  const wrapper = Object.create(Request.prototype) as Request;
  for (const key of ["url", "method", "headers", "body", "signal"] as const)
    Object.defineProperty(wrapper, key, { value: input[key] });
  return wrapper;
}

beforeEach(() => {
  mocked.registrationsEnabled = true;
  vi.stubEnv("APP_ORIGIN", appOrigin);
  vi.stubEnv("MAPPINDO_DEV_ORIGINS", "");
  vi.stubEnv("MAPPINDO_PROXY_SECRET", proxySecret);
  mocked.handler.mockReset().mockImplementation(async (input: Request) =>
    Response.json({
      method: input.method,
      body: await input.text(),
      headers: Object.fromEntries(input.headers),
    }),
  );
});
afterEach(() => vi.unstubAllEnvs());

it("pauses only new signup when registrations are disabled", async () => {
  mocked.registrationsEnabled = false;
  const signup = await POST(request("sign-up/email", "POST", {}));
  expect(signup.status).toBe(503);
  expect((await signup.json()).error).toBe("Los nuevos registros están temporalmente pausados.");
  expect(mocked.handler).not.toHaveBeenCalled();
  expect((await POST(request("sign-in/email", "POST", {}))).status).toBe(200);
  expect((await POST(request("forget-password", "POST", {}))).status).toBe(200);
});

it("forwards an intact sign-in body and normal headers without trusting forged client IPs", async () => {
  const body = { email: "synthetic@example.test", password: "synthetic-value" };
  const response = await POST(
    requestLike(request("sign-in/email", "POST", body, {
      "x-real-ip": "203.0.113.10",
      "x-forwarded-for": "203.0.113.11",
      "cf-connecting-ip": "203.0.113.12",
      "x-mappindo-proxy-secret": "forged",
    })),
  );
  expect(response.status).toBe(200);
  const forwarded = await response.json();
  expect(JSON.parse(forwarded.body)).toEqual(body);
  expect(forwarded.method).toBe("POST");
  expect(forwarded.headers).toMatchObject({
    "content-type": "application/json",
    cookie: "test-cookie=synthetic",
    origin: appOrigin,
    "x-real-ip": "127.0.0.1",
  });
  expect(forwarded.headers).not.toHaveProperty("x-forwarded-for");
  expect(forwarded.headers).not.toHaveProperty("cf-connecting-ip");
  expect(forwarded.headers).not.toHaveProperty("x-mappindo-proxy-secret");
  expect(mocked.handler).toHaveBeenCalledTimes(1);
});

it("accepts only the configured proxy identity and removes its credential", async () => {
  const response = await POST(
    requestLike(request("sign-in/email", "POST", { email: "synthetic@example.test" }, {
      "x-real-ip": "192.0.2.12",
      "x-mappindo-proxy-secret": proxySecret,
    })),
  );
  const forwarded = await response.json();
  expect(forwarded.headers["x-real-ip"]).toBe("192.0.2.12");
  expect(forwarded.headers).not.toHaveProperty("x-mappindo-proxy-secret");
});

it("requires the application origin for verification resend before forwarding the intact request", async () => {
  const body = { email: "synthetic@example.test", callbackURL: "/email-verified?returnTo=%2Fprofile" };
  const forbidden = await POST(request("send-verification-email", "POST", body, { origin: "https://evil.test" }));
  expect(forbidden.status).toBe(403);
  expect(mocked.handler).not.toHaveBeenCalled();
  const missing = await POST(request("send-verification-email", "POST", body, { origin: "" }));
  expect(missing.status).toBe(403);
  expect(mocked.handler).not.toHaveBeenCalled();
  const accepted = await POST(requestLike(request("send-verification-email", "POST", body)));
  expect(accepted.status).toBe(200);
  expect(JSON.parse((await accepted.json()).body)).toEqual(body);
});

it("validates confirmation and strips it before Better Auth receives sign-up", async () => {
  const body = {
    name: "Synthetic User",
    email: "synthetic@example.test",
    password: "Synthetic-Password-123!",
    confirmPassword: "Synthetic-Password-123!",
    acceptUserTerms: true,
    acceptPrivacyPolicy: true,
    userTermsVersionId: "terms-test",
    privacyPolicyVersionId: "privacy-test",
  };
  const invalid = await POST(request("sign-up/email", "POST", {
    ...body,
    confirmPassword: "different-value",
  }));
  expect(invalid.status).toBe(422);
  expect(mocked.handler).not.toHaveBeenCalled();

  const response = await POST(request("sign-up/email", "POST", body));
  expect(response.status).toBe(200);
  const forwarded = await response.json();
  expect(JSON.parse(forwarded.body)).toEqual({
    name: body.name,
    email: body.email,
    password: body.password,
  });
  expect(forwarded.headers).toMatchObject({
    "content-type": "application/json",
    cookie: "test-cookie=synthetic",
    origin: appOrigin,
    "x-real-ip": "127.0.0.1",
  });
  expect(forwarded.headers).not.toHaveProperty("content-length");
});

it.each(["sign-out", "request-password-reset"])(
  "forwards %s POST without consuming its body",
  async (operation) => {
    const body = { operation, marker: "synthetic" };
    const response = await POST(requestLike(request(operation, "POST", body)));
    expect(response.status).toBe(200);
    expect(JSON.parse((await response.json()).body)).toEqual(body);
  },
);

it.each(["get-session", "verify-email"])(
  "forwards %s GET without a body",
  async (operation) => {
    const response = await GET(requestLike(request(operation, "GET")));
    expect(response.status).toBe(200);
    expect((await response.json()).body).toBe("");
  },
);
