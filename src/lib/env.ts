import "server-only";
import { z } from "zod";
const schema = z.object({
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32),
  APP_ORIGIN: z.url(),
  SMTP_HOST: z.string().min(1),
  SMTP_PORT: z.coerce.number().int().positive(),
  EMAIL_FROM: z.string().min(1),
});
export function env() {
  const value = schema.parse(process.env);
  if (
    process.env.NODE_ENV === "production" &&
    !value.APP_ORIGIN.startsWith("https://")
  )
    throw new Error("HTTPS is required");
  return value;
}
