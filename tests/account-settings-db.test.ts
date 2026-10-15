import "dotenv/config";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
const state = vi.hoisted(() => ({ headers: new Headers() }));
vi.mock("next/headers", () => ({ headers: async () => state.headers }));
vi.mock("@/lib/mail", () => ({
  sendMail: vi.fn().mockResolvedValue(undefined),
}));
import { db } from "@/lib/db";
import { auth } from "@/modules/auth/auth";
import { POST as authRoute } from "@/app/api/auth/[...all]/route";
import { PATCH as editAccount } from "@/app/api/profile/account/route";
import { hasLocalPassword } from "@/modules/auth/account-settings";
import { POST as editProvider } from "@/app/api/provider/route";

const request = (
  path: string,
  body: object,
  cookie = "",
  origin = "http://localhost:3000",
) =>
  new Request(`http://localhost:3000${path}`, {
    method: path === "/api/profile/account" ? "PATCH" : "POST",
    headers: { origin, cookie, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
const cookieOf = (response: Response) => {
  const cookie = response.headers
    .get("set-cookie")
    ?.match(/better-auth\.session_token=([^;]+)/)?.[0];
  expect(cookie).toBeTruthy();
  return cookie!;
};

describe.skipIf(process.env.MAPPINDO_BOOKINGS_DB_TEST !== "1")(
  "own account changes with real Better Auth sessions",
  () => {
    beforeAll(() => {
      expect(new URL(process.env.DATABASE_URL!).pathname).toMatch(
        /^\/mappindo_e1b_test_[a-f0-9]{12}$/,
      );
      vi.stubEnv("APP_ORIGIN", "http://localhost:3000");
    });
    afterAll(async () => {
      vi.unstubAllEnvs();
      await db().$disconnect();
    });

    async function fixture(
      type: "TRAVELER" | "LOCAL_HOST" | "PROFESSIONAL_GUIDE" | "ADMIN",
    ) {
      const id = crypto.randomUUID();
      const password = `Synthetic-current-${id}`;
      const { hashPassword } = await import("better-auth/crypto");
      const user = await db().user.create({
        data: {
          id,
          name: "Nombre de cuenta",
          email: `account-${id}@example.test`,
          emailVerified: true,
          roles: {
            create: [
              { role: type === "ADMIN" ? "ADMIN" : "USER" },
              ...(type === "LOCAL_HOST" || type === "PROFESSIONAL_GUIDE"
                ? [{ role: "PROVIDER" as const }]
                : []),
            ],
          },
          accounts: {
            create: {
              id,
              accountId: id,
              providerId: "credential",
              password: await hashPassword(password),
            },
          },
          ...(type === "LOCAL_HOST" || type === "PROFESSIONAL_GUIDE"
            ? {
                provider: {
                  create: {
                    type,
                    displayName: "Nombre público del proveedor",
                    city: "Bogotá",
                    bio: "",
                    languages: ["es"],
                  },
                },
              }
            : {}),
        },
      });
      // Fixture sessions use the real auth API without sharing the HTTP login IP budget.
      const login = await auth().api.signInEmail({
        body: { email: user.email, password },
        asResponse: true,
      });
      expect(login.status).toBe(200);
      return { user, password, cookie: cookieOf(login) };
    }

    it.each(["TRAVELER", "LOCAL_HOST", "PROFESSIONAL_GUIDE", "ADMIN"] as const)(
      "persists only the authenticated %s account name",
      async (type) => {
        const owner = await fixture(type);
        state.headers = new Headers({ cookie: owner.cookie });
        expect(await hasLocalPassword(owner.user.id)).toBe(true);
        expect(
          (
            await editAccount(
              request("/api/profile/account", {
                name: "  Nombre actualizado  ",
              }),
            )
          ).status,
        ).toBe(200);
        expect(
          (await db().user.findUniqueOrThrow({ where: { id: owner.user.id } }))
            .name,
        ).toBe("Nombre actualizado");
        if (type === "LOCAL_HOST" || type === "PROFESSIONAL_GUIDE")
          expect(
            (
              await db().providerProfile.findUniqueOrThrow({
                where: { userId: owner.user.id },
              })
            ).displayName,
          ).toBe("Nombre actualizado");
        expect(
          (
            await editAccount(
              request("/api/profile/account", {
                name: " ",
                userId: "other-account",
              }),
            )
          ).status,
        ).toBe(422);
        expect(
          (
            await editAccount(
              request("/api/profile/account", {
                name: "Other",
                userId: "other-account",
              }),
            )
          ).status,
        ).toBe(422);
        expect(
          (
            await editAccount(
              request(
                "/api/profile/account",
                { name: "Other" },
                "",
                "https://untrusted.example.test",
              ),
            )
          ).status,
        ).toBe(403);
      },
    );

    it.each(["LOCAL_HOST", "PROFESSIONAL_GUIDE"] as const)("retains the %s public name across login and stale profile edits", async (type) => {
      const owner = await fixture(type);
      state.headers = new Headers({ cookie: owner.cookie });
      expect((await editAccount(request("/api/profile/account", { name: "Nombre visible actualizado" }))).status).toBe(200);
      const login = await auth().api.signInEmail({ body: { email: owner.user.email, password: owner.password }, asResponse: true });
      state.headers = new Headers({ cookie: cookieOf(login) });
      expect((await auth().api.getSession({ headers: state.headers }))?.user.name).toBe("Nombre visible actualizado");
      for (const legacy of [false, true]) {
        const response = await editProvider(request("/api/provider", {
          ...(legacy ? { displayName: "Nombre obsoleto" } : {}),
          city: "Medellín", bio: "Biografía editada", languages: ["es", "en"], type,
        }, owner.cookie));
        expect(response.status).toBe(200);
        expect(await db().providerProfile.findUniqueOrThrow({ where: { userId: owner.user.id } })).toMatchObject({ displayName: "Nombre visible actualizado", city: "Medellín", bio: "Biografía editada", languages: ["es", "en"] });
      }
      await db().userRole.deleteMany({ where: { userId: owner.user.id, role: "PROVIDER" } });
      expect((await editAccount(request("/api/profile/account", { name: "Cambio no autorizado" }))).status).toBe(403);
      expect((await db().user.findUniqueOrThrow({ where: { id: owner.user.id } })).name).toBe("Nombre visible actualizado");
      expect((await db().providerProfile.findUniqueOrThrow({ where: { userId: owner.user.id } })).displayName).toBe("Nombre visible actualizado");
    });

    it("rolls back both names when either database update fails", async () => {
      const owner = await fixture("LOCAL_HOST");
      state.headers = new Headers({ cookie: owner.cookie });
      await db().$executeRawUnsafe(`ALTER TABLE "User" ADD CONSTRAINT "qa_account_name_failure" CHECK (name <> 'Atomic rejection QA')`);
      try {
        expect((await editAccount(request("/api/profile/account", { name: "Atomic rejection QA" }))).status).toBe(500);
        expect((await db().user.findUniqueOrThrow({ where: { id: owner.user.id } })).name).toBe("Nombre de cuenta");
        expect((await db().providerProfile.findUniqueOrThrow({ where: { userId: owner.user.id } })).displayName).toBe("Nombre público del proveedor");
      } finally { await db().$executeRawUnsafe(`ALTER TABLE "User" DROP CONSTRAINT "qa_account_name_failure"`); }
    });

    it("does not create a provider for tourists and cannot target another provider", async () => {
      const tourist = await fixture("TRAVELER");
      const other = await fixture("PROFESSIONAL_GUIDE");
      state.headers = new Headers({ cookie: tourist.cookie });
      expect((await editAccount(request("/api/profile/account", { name: "Turista actualizado" }))).status).toBe(200);
      expect(await db().providerProfile.findUnique({ where: { userId: tourist.user.id } })).toBeNull();
      expect((await editAccount(request("/api/profile/account", { name: "Otro nombre", userId: other.user.id }))).status).toBe(422);
      expect((await db().providerProfile.findUniqueOrThrow({ where: { userId: other.user.id } })).displayName).toBe("Nombre público del proveedor");
    });

    it("requires a public name for initial provider enrollment", async () => {
      const owner = await fixture("TRAVELER");
      state.headers = new Headers({ cookie: owner.cookie });
      const data = { city: "Bogotá", bio: "", type: "LOCAL_HOST", languages: ["es"] };
      expect((await editProvider(request("/api/provider", data, owner.cookie))).status).toBe(422);
      expect(await db().providerProfile.findUnique({ where: { userId: owner.user.id } })).toBeNull();
      expect((await editProvider(request("/api/provider", { ...data, displayName: "Nuevo anfitrión" }, owner.cookie))).status).toBe(200);
    });

    it("requires current password, rotates sessions and preserves login with the new password", async () => {
      const owner = await fixture("TRAVELER");
      const second = await auth().api.signInEmail({
        body: { email: owner.user.email, password: owner.password },
        asResponse: true,
      });
      const otherCookie = cookieOf(second);
      state.headers = new Headers({ cookie: owner.cookie });
      const next = `Synthetic-next-${crypto.randomUUID()}`;
      const change = (body: object, cookie = owner.cookie) =>
        authRoute(request("/api/auth/change-password", body, cookie));
      expect(
        (
          await change({
            currentPassword: "incorrect",
            newPassword: next,
            revokeOtherSessions: true,
          })
        ).status,
      ).toBe(400);
      expect(
        (
          await change({
            currentPassword: owner.password,
            newPassword: "short",
            revokeOtherSessions: true,
          })
        ).status,
      ).toBe(400);
      const response = await change({
        currentPassword: owner.password,
        newPassword: next,
        revokeOtherSessions: true,
      });
      expect(response.status).toBe(200);
      const updatedCookie = cookieOf(response);
      expect(
        await auth().api.getSession({
          headers: new Headers({ cookie: otherCookie }),
        }),
      ).toBeNull();
      expect(
        await auth().api.getSession({
          headers: new Headers({ cookie: owner.cookie }),
        }),
      ).toBeNull();
      expect(
        (
          await auth().api.getSession({
            headers: new Headers({ cookie: updatedCookie }),
          })
        )?.user.id,
      ).toBe(owner.user.id);
      expect(
        (
          await authRoute(
            request("/api/auth/sign-in/email", {
              email: owner.user.email,
              password: owner.password,
            }),
          )
        ).status,
      ).toBe(401);
      expect(
        (
          await authRoute(
            request("/api/auth/sign-in/email", {
              email: owner.user.email,
              password: next,
            }),
          )
        ).status,
      ).toBe(200);
      state.headers = new Headers();
      expect(
        (
          await editAccount(
            request("/api/profile/account", { name: "No session" }),
          )
        ).status,
      ).toBe(401);
      expect(
        (await change({ currentPassword: next, newPassword: next }, "")).status,
      ).toBe(401);
    });

    it("does not fabricate a password method or allow changes for a suspended account", async () => {
      const owner = await fixture("TRAVELER");
      await db().account.deleteMany({ where: { userId: owner.user.id } });
      expect(await hasLocalPassword(owner.user.id)).toBe(false);
      await db().user.update({
        where: { id: owner.user.id },
        data: { suspendedAt: new Date() },
      });
      state.headers = new Headers({ cookie: owner.cookie });
      expect(
        (
          await editAccount(
            request("/api/profile/account", { name: "Blocked" }),
          )
        ).status,
      ).toBe(403);
      expect(
        (
          await authRoute(
            request(
              "/api/auth/change-password",
              {
                currentPassword: owner.password,
                newPassword: "Synthetic-next-password",
              },
              owner.cookie,
            ),
          )
        ).status,
      ).toBe(403);
    });
  },
);
