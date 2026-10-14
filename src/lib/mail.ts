import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env";
import { join } from "node:path";
import { mailTemplate } from "./mail-template";
import { mailText, validatedMailAction, type TransactionalMail } from "./mail-content";
import { z } from "zod";

export async function sendMail(
  to: string,
  message: TransactionalMail,
  options: { replyTo?: string } = {},
) {
  // Accept one address only, never display names, lists or header delimiters.
  const replyTo = options.replyTo === undefined ? undefined : z.email().max(254).parse(options.replyTo);
  const config = env();
  if (message.action && !validatedMailAction(message.action, config.APP_ORIGIN))
    throw new Error("Invalid transactional email action");
  const transport = nodemailer.createTransport({
    host: config.SMTP_HOST,
    port: config.SMTP_PORT,
    secure: process.env.SMTP_SECURE === "true",
    requireTLS: process.env.NODE_ENV === "production",
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASSWORD }
      : undefined,
    connectionTimeout: 10000,
    socketTimeout: 10000,
  });
  await transport.sendMail({
    from: config.EMAIL_FROM,
    to,
    ...(replyTo ? { replyTo } : {}),
    subject: message.subject,
    text: mailText(message, config.APP_ORIGIN),
    html: mailTemplate(message, config.APP_ORIGIN),
    attachments: [
      {
        filename: "mappindo.png",
        path: join(process.cwd(), "public/brand/logo-email-light.png"),
        cid: "mappindo-logo",
      },
      {
        filename: "mappindo-dark.png",
        path: join(process.cwd(), "public/brand/logo-email-dark.png"),
        cid: "mappindo-logo-dark",
      },
    ],
  });
}
