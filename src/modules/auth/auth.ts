import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { sendMail } from "@/lib/mail";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { trustedAppOrigins } from "@/lib/development-origins";
import { recordSignupLegal } from "@/modules/legal/signup";
import { authenticationMail } from "@/lib/mail-content";
import { initialAvatarPreset } from "./initial-avatar";
let instance: ReturnType<typeof createAuth> | undefined;
function createAuth() {
  const config = env();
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
        sendMail(user.email, authenticationMail("password-reset", url)),
    },
    emailVerification: {
      sendOnSignUp: true,
      autoSignInAfterVerification: false,
      sendVerificationEmail: async ({ user, url }) =>
        sendMail(user.email, authenticationMail("verification", url)),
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
        "/change-password": { window: 60, max: 5 },
        "/send-verification-email": { window: 60, max: 1 },
      },
    },
    advanced: { ipAddress: { ipAddressHeaders: ["x-real-ip"] } },
    databaseHooks: {
      user: {
        create: {
          after: async (user) => {
            const initialAvatar = initialAvatarPreset(user.name, user.id);
            if (initialAvatar) {
              try {
                await db().user.update({
                  where: { id: user.id },
                  data: { avatarPresetId: initialAvatar },
                });
              } catch {
                // The database default remains the general-pool fallback.
              }
            }
            await recordSignupLegal(user.id);
          },
        },
      },
    },
  });
}
export function auth() {
  return (instance ??= createAuth());
}
