import "dotenv/config";
import assert from "node:assert/strict";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const context = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => context.headers }));
vi.mock("@/lib/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

import { POST } from "@/app/api/auth/[...all]/route";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { ensurePublishedLegal } from "./helpers/legal-db";

const proxySecret = "proxy-secret-for-auth-route-tests-123456789";
const password = `Synthetic-${crypto.randomUUID()}-Secret!`;
let termsId = "";
let privacyId = "";

function request(path: string, email: string, ip: string, passwordValue = password) {
  return new Request(`http://localhost:3000/api/auth/${path}`, {
    method: "POST",
    headers: {
      origin: "http://localhost:3000",
      "content-type": "application/json",
      "x-real-ip": ip,
      "x-mappindo-proxy-secret": proxySecret,
    },
    body: JSON.stringify({ email, password: passwordValue }),
  });
}

function requestLike(input: Request): Request {
  const wrapper = Object.create(Request.prototype) as Request;
  for (const key of ["url", "method", "headers", "body", "signal"] as const)
    Object.defineProperty(wrapper, key, { value: input[key] });
  return wrapper;
}

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")(
  "real Better Auth route on isolated PostgreSQL",
  () => {
    beforeAll(async () => {
      expect(process.env.NODE_ENV).toBe("test");
      expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(
        /^\/mappindo_e1b_test_[a-f0-9]{12}$/,
      );
      vi.stubEnv("MAPPINDO_PROXY_SECRET", proxySecret);
      termsId = (await ensurePublishedLegal(db(), "USER_TERMS")).id;
      privacyId = (await ensurePublishedLegal(db(), "PRIVACY_POLICY")).id;
    });
    afterAll(async () => {
      vi.unstubAllEnvs();
      await db().$disconnect();
    });

    async function user(verified: boolean) {
      const email = `auth-route-${crypto.randomUUID()}@example.test`;
      const signup = await POST(
        new Request("http://localhost:3000/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            "content-type": "application/json",
            "x-real-ip": "192.0.2.50",
            "x-mappindo-proxy-secret": proxySecret,
          },
          body: JSON.stringify({
            name: "Synthetic Auth User",
            email,
            password,
            confirmPassword: password,
            acceptUserTerms: true,
            acceptPrivacyPolicy: true,
            userTermsVersionId: termsId,
            privacyPolicyVersionId: privacyId,
          }),
        }),
      );
      expect(signup.status).toBe(200);
      expect(await db().legalAcceptance.count({ where: { user: { email } } })).toBe(2);
      if (verified)
        await db().user.update({ where: { email }, data: { emailVerified: true } });
      return email;
    }

    it("rejects missing and stale signup consents before Better Auth creates a user", async () => {
      const email = `legal-rejected-${crypto.randomUUID()}@example.test`;
      const base = { name: "Legal test", email, password, confirmPassword: password, acceptUserTerms: true, acceptPrivacyPolicy: true, userTermsVersionId: termsId, privacyPolicyVersionId: privacyId };
      for (const patch of [{ acceptUserTerms: false }, { acceptPrivacyPolicy: false }, { userTermsVersionId: "stale" }, { privacyPolicyVersionId: "stale" }]) {
        const response = await POST(new Request("http://localhost:3000/api/auth/sign-up/email", { method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json" }, body: JSON.stringify({ ...base, ...patch }) }));
        expect(response.status).toBeGreaterThanOrEqual(400);
        expect(response.status).toBeLessThan(500);
      }
      expect(await db().user.count({ where: { email } })).toBe(0);
    });

    it("signs in a verified user through the real route and authorizes the new session", async () => {
      const email = await user(true);
      const response = await POST(requestLike(request("sign-in/email", email, "192.0.2.51")));
      expect(response.status).toBe(200);
      const cookie = response.headers.get("set-cookie")?.match(/better-auth\.session_token=[^;]+/)?.[0];
      assert.ok(cookie, "Sign-in must return a session cookie");
      context.headers = new Headers({ cookie });
      expect((await actor()).email).toBe(email);
      expect(await db().session.count({ where: { user: { email } } })).toBe(1);
    });

    it("rejects a wrong password as an auth error, never a server failure", async () => {
      const email = await user(true);
      const response = await POST(
        requestLike(request("sign-in/email", email, "192.0.2.52", "wrong-password")),
      );
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(await db().session.count({ where: { user: { email } } })).toBe(0);
    });

    it("keeps email verification required before sign-in", async () => {
      const email = await user(false);
      const response = await POST(requestLike(request("sign-in/email", email, "192.0.2.53")));
      expect(response.status).toBeGreaterThanOrEqual(400);
      expect(response.status).toBeLessThan(500);
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(await db().session.count({ where: { user: { email } } })).toBe(0);
    });
  },
);
