import "server-only";
import nodemailer from "nodemailer";
import { env } from "./env";
import { join } from "node:path";
import { mailTemplate, type MailAction } from "./mail-template";

export async function sendMail(
  to: string,
  subject: string,
  text: string,
  action?: MailAction,
) {
  const config = env();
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
    subject,
    text,
    html: mailTemplate(subject, text, action),
    attachments: [
      {
        filename: "mappindo.png",
        path: join(process.cwd(), "public/brand/logo-email.png"),
        cid: "mappindo-logo",
      },
    ],
  });
}
