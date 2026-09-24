import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => state.headers }));
vi.mock("@/lib/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

import { auth } from "@/modules/auth/auth";
import { db } from "@/lib/db";
import { POST as saveProvider } from "@/app/api/provider/route";
import { changeUserState } from "@/modules/admin/user-state";

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")(
  "A-01 with a real pre-revocation Better Auth session",
  () => {
    beforeAll(() => {
      expect(process.env.NODE_ENV).toBe("test");
      expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(
        /^\/mappindo_e1b_test_[a-f0-9]{12}$/,
      );
    });
    afterAll(async () => {
      await db().$disconnect();
    });

    it("keeps the cookie valid but denies provider edits after Admin revokes the live role", async () => {
      expect(auth().options.rateLimit).toMatchObject({
        enabled: true, storage: "database", window: 60, max: 30,
        customRules: {
          "/sign-in/email": { window: 60, max: 5 },
          "/sign-up/email": { window: 60, max: 3 },
          "/request-password-reset": { window: 60, max: 3 },
        },
      });
      const suffix = crypto.randomUUID();
      const email = `old-session-${suffix}@example.test`;
      const password = `Synthetic-${suffix}-Secret!`;
      const authRequest = (operation: string) =>
        new Request(`http://localhost:3000/api/auth/${operation}`, {
          method: "POST",
          headers: { origin: "http://localhost:3000", "content-type": "application/json" },
          body: JSON.stringify({ name: "Synthetic Owner", email, password }),
        });
      const signup = await auth().handler(authRequest("sign-up/email"));
      expect(signup.status).toBe(200);
      const owner = await db().user.findUniqueOrThrow({ where: { email } });
      await db().user.update({ where: { id: owner.id }, data: { emailVerified: true } });
      const login = await auth().handler(authRequest("sign-in/email"));
      expect(login.status).toBe(200);
      const cookie = login.headers.get("set-cookie")?.match(/better-auth\.session_token=([^;]+)/)?.[0];
      expect(cookie).toBeTruthy();
      state.headers = new Headers({ cookie: cookie! });
      const profile = {
        displayName: "Guía sintético", city: "Bogotá", bio: "Perfil aislado",
        type: "LOCAL_HOST", languages: ["es"],
      };
      const request = () => new Request("http://localhost:3000/api/provider", {
        method: "POST",
        headers: { origin: "http://localhost:3000", "content-type": "application/json" },
        body: JSON.stringify(profile),
      });
      expect((await saveProvider(request())).status).toBe(200);
      const admin = await db().user.create({
        data: {
          id: `admin-${suffix}`,
          email: `admin-${suffix}@example.test`, name: "Admin", emailVerified: true,
          roles: { create: { role: "ADMIN" } },
        },
      });
      await changeUserState(admin.id, owner.id, {
        operation: "ROLE", role: "PROVIDER", enabled: false,
        expected: "true", reason: "Revocación sintética",
      });
      expect(await db().session.count({ where: { userId: owner.id } })).toBe(1);
      expect((await auth().api.getSession({ headers: state.headers }))?.user.id).toBe(owner.id);
      expect((await saveProvider(request())).status).toBe(403);
      expect((await saveProvider(request())).status).toBe(403);
      expect(await db().userRole.count({ where: { userId: owner.id, role: "PROVIDER" } })).toBe(0);
    });
  },
);
