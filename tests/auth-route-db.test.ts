import "dotenv/config";
import assert from "node:assert/strict";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const context = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => context.headers }));
const mail = vi.hoisted(() => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));
vi.mock("@/lib/mail", () => mail);

import { GET, POST } from "@/app/api/auth/[...all]/route";
import { actor } from "@/modules/auth/authorization";
import { db } from "@/lib/db";
import { ensurePublishedLegal } from "./helpers/legal-db";
import { createEmailVerificationToken } from "better-auth/api";
import { initialAvatarPreset } from "@/modules/auth/initial-avatar";
import { avatarIds } from "@/modules/auth/avatars";

const proxySecret = "proxy-secret-for-auth-route-tests-123456789";
const password = `Synthetic-${crypto.randomUUID()}-Secret!`;
let termsId = "";
let privacyId = "";
let signupIdentity = 50;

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

    async function user(verified: boolean, name = "Synthetic Auth User") {
      const email = `auth-route-${crypto.randomUUID()}@example.test`;
      const signup = await POST(
        new Request("http://localhost:3000/api/auth/sign-up/email", {
          method: "POST",
          headers: {
            origin: "http://localhost:3000",
            "content-type": "application/json",
            "x-real-ip": `192.0.2.${signupIdentity++}`,
            "x-mappindo-proxy-secret": proxySecret,
          },
          body: JSON.stringify({
            name,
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

    it("sets a stable initial preset for a clear first name and keeps the general fallback", async () => {
      const knownEmail = await user(false, "María Fernanda");
      const known = await db().user.findUniqueOrThrow({ where: { email: knownEmail } });
      expect(known.avatarPresetId).toBe(initialAvatarPreset(known.name, known.id));
      const unknownEmail = await user(false, "Alex Rivera");
      const unknown = await db().user.findUniqueOrThrow({ where: { email: unknownEmail } });
      expect(initialAvatarPreset(unknown.name, unknown.id)).toBeNull();
      expect(avatarIds).toContain(unknown.avatarPresetId);
    });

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

    it("verifies through the real token, then requires login and revokes the session on password reset", async () => {
      const email = await user(false);
      const expiredToken = await createEmailVerificationToken(process.env.BETTER_AUTH_SECRET!, email, undefined, -30);
      const expiredVerification = await GET(new Request(`http://localhost:3000/api/auth/verify-email?token=${expiredToken}&callbackURL=%2Femail-verified`));
      expect(expiredVerification.status).toBe(302);
      expect(expiredVerification.headers.get("location")).toContain("error=TOKEN_EXPIRED");
      expect((await db().user.findUniqueOrThrow({ where: { email } })).emailVerified).toBe(false);
      const verification = mail.sendMail.mock.calls.findLast(call => call[0] === email && call[1].type === "verification")![1];
      const verified = await GET(new Request(verification.action.url));
      expect([200, 302]).toContain(verified.status);
      expect(verified.headers.get("set-cookie")).toBeNull();
      expect((await db().user.findUniqueOrThrow({ where: { email } })).emailVerified).toBe(true);
      expect(await db().session.count({ where: { user: { email } } })).toBe(0);
      const signedIn = await POST(request("sign-in/email", email, "192.0.2.91"));
      expect(signedIn.status).toBe(200);
      expect(await db().session.count({ where: { user: { email } } })).toBe(1);

      const resetRequest = await POST(new Request("http://localhost:3000/api/auth/request-password-reset", {
        method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", "x-real-ip": "192.0.2.92", "x-mappindo-proxy-secret": proxySecret },
        body: JSON.stringify({ email, redirectTo: "/reset-password" }),
      }));
      expect(resetRequest.status).toBe(200);
      const resetMail = mail.sendMail.mock.calls.findLast(call => call[0] === email && call[1].type === "password-reset")![1];
      const resetLink = await GET(new Request(resetMail.action.url));
      expect(resetLink.status).toBe(302);
      const token = new URL(resetLink.headers.get("location")!, "http://localhost:3000").searchParams.get("token");
      expect(token).toBeTruthy();
      const reset = (value: string) => POST(new Request("http://localhost:3000/api/auth/reset-password", {
        method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", "x-real-ip": "192.0.2.93", "x-mappindo-proxy-secret": proxySecret },
        body: JSON.stringify({ token: value, newPassword: `Updated-${password}` }),
      }));
      expect((await reset(token!)).status).toBe(200);
      expect(await db().session.count({ where: { user: { email } } })).toBe(0);
      expect((await reset(token!)).status).toBeGreaterThanOrEqual(400);
      expect((await reset("expired-synthetic-token")).status).toBeGreaterThanOrEqual(400);
      // A persisted, properly formed token whose actual expiry is in the past.
      await db().verification.create({ data: { id: crypto.randomUUID(), identifier: "reset-password:expired-db-token", value: (await db().user.findUniqueOrThrow({ where: { email } })).id, expiresAt: new Date(Date.now() - 60_000) } });
      expect((await reset("expired-db-token")).status).toBeGreaterThanOrEqual(400);
    });

    it("returns the same resend response for pending, verified and absent accounts and limits repeats", async () => {
      const pending = await user(false);
      const verified = await user(true);
      const resend = (email: string, ip: string, origin = "http://localhost:3000") => POST(new Request("http://localhost:3000/api/auth/send-verification-email", {
        method: "POST", headers: { origin, "content-type": "application/json", "x-real-ip": ip, "x-mappindo-proxy-secret": proxySecret },
        body: JSON.stringify({ email, callbackURL: "/email-verified?returnTo=%2Fprofile" }),
      }));
      const responses = await Promise.all([
        resend(pending, "192.0.2.101"), resend(verified, "192.0.2.102"), resend("absent-synthetic@example.test", "192.0.2.103"),
      ]);
      for (const response of responses) {
        expect(response.status).toBe(200);
        expect(await response.json()).toEqual({ status: true });
        expect(response.headers.get("set-cookie")).toBeNull();
      }
      expect((await resend(pending, "192.0.2.101")).status).toBe(429);
      expect((await resend(pending, "192.0.2.104", "https://evil.test")).status).toBe(403);
    });

    it("does not reveal an existing account through duplicate signup or create a session", async () => {
      const email = await user(false);
      const response = await POST(new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json", "x-real-ip": "192.0.2.110", "x-mappindo-proxy-secret": proxySecret },
        body: JSON.stringify({ name: "Synthetic duplicate", email, password, confirmPassword: password, acceptUserTerms: true, acceptPrivacyPolicy: true, userTermsVersionId: termsId, privacyPolicyVersionId: privacyId }),
      }));
      expect(response.status).toBe(200);
      expect((await response.json()).token).toBeNull();
      expect(response.headers.get("set-cookie")).toBeNull();
      expect(await db().user.count({ where: { email } })).toBe(1);
      expect(await db().legalAcceptance.count({ where: { user: { email } } })).toBe(2);
      expect(await db().session.count({ where: { user: { email } } })).toBe(0);
    });
  },
);
