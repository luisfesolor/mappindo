import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { sendMail } from "@/lib/mail";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { trustedAppOrigins } from "@/lib/development-origins";
let instance: ReturnType<typeof createAuth> | undefined;
function createAuth() {
  const config = env();
  async function mail(to: string, subject: string, url: string) {
    await sendMail(
      to,
      subject,
      `${subject}\n\n${url}\n\nSi no solicitaste este mensaje, puedes ignorarlo.`,
      { label: subject.startsWith("Recupera") ? "Recuperar mi acceso" : "Verificar mi correo", url },
    );
  }
  return betterAuth({
    appName: "Mappindo",
    baseURL: config.APP_ORIGIN,
    secret: config.BETTER_AUTH_SECRET,
    trustedOrigins: trustedAppOrigins(),
    database: prismaAdapter(db(), { provider: "postgresql" }),
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 8,
      maxPasswordLength: 128,
      requireEmailVerification: true,
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) =>
        mail(user.email, "Recupera tu acceso a Mappindo", url),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url }) =>
        mail(user.email, "Verifica tu correo en Mappindo", url),
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      window: 60,
      max: 30,
      customRules: {
        "/sign-in/email": { window: 60, max: 5 },
        "/sign-up/email": { window: 60, max: 3 },
        "/request-password-reset": { window: 60, max: 3 },
      },
    },
    advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            await db().userRole.create({
              data: { userId: user.id, role: "USER" },
            });
          },
        },
      },
    },
  });
}
export function auth() {
  return (instance ??= createAuth());
}
