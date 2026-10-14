import { mkdir, readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { authenticationMail, bookingMail, contactMail, mailTypes } from "../src/lib/mail-content";
import { mailTemplate } from "../src/lib/mail-template";
import { mailText } from "../src/lib/mail-content";
import { sendMail } from "../src/lib/mail";

const origin = process.env.APP_ORIGIN || "";
const database = new URL(process.env.DATABASE_URL || "");
if (process.env.NODE_ENV !== "development" || origin !== "http://localhost:3000" ||
  !["127.0.0.1", "localhost"].includes(process.env.SMTP_HOST || "") || process.env.SMTP_PORT !== "1025" ||
  !["127.0.0.1", "localhost"].includes(database.hostname) || !["/mappindo_poststaging_qa_20260929_01", "/mappindo_hotfix_qa_20261014"].includes(database.pathname) ||
  process.env.SMTP_USER || process.env.SMTP_PASSWORD || process.env.SMTP_SECURE === "true")
  throw new Error("Use the dedicated local QA runner with unauthenticated Mailpit on localhost:1025.");

const messages = [
  authenticationMail("verification", `${origin}/api/auth/verify-email?token=synthetic-preview-not-valid&callbackURL=%2Femail-verified%3FreturnTo%3D%252Fprofile`),
  authenticationMail("password-reset", `${origin}/api/auth/reset-password/synthetic-preview-not-valid?callbackURL=%2Freset-password`),
  ...[false, true].flatMap(cancelled => [false, true].map(creator => bookingMail({
    cancelled, creator, details: "Plan sintético: un paseo por la ciudad · Bogotá\n30 de septiembre de 2026, 10:00 (America/Bogota)\n2 personas · $ 80.000 COP\nCon Creadora QA\nPunto de encuentro: entrada de prueba\nViajero: Persona QA\nReferencia: synthetic-preview",
    url: `${origin}${creator ? "/provider/bookings" : "/bookings/synthetic-preview"}`,
  }))),
  ...([ ["GENERAL", "Consulta general"], ["SUPPORT", "Soporte"], ["PRIVACY_PQR", "Privacidad / PQR"] ] as const).map(([reason, label]) => contactMail({
    reason, name: "Persona QA", email: "visitor@example.test", message: "Este es un mensaje sintético para revisar la plantilla. No requiere respuesta ni corresponde a una solicitud real.",
  }, label)),
];
if (new Set(messages.map(message => message.type)).size !== mailTypes.length) throw new Error("Preview coverage is incomplete.");
const output = resolve("work/post-staging/emails");
await mkdir(output, { recursive: true });
const logo = (await readFile("public/brand/logo-email-light.png")).toString("base64");
const darkLogo = (await readFile("public/brand/logo-email-dark.png")).toString("base64");
const artwork = (await readFile("public/brand/email-landscape.png")).toString("base64");
for (const message of messages) {
  const html = mailTemplate(message, origin).replaceAll("cid:mappindo-logo-dark", `data:image/png;base64,${darkLogo}`).replaceAll("cid:mappindo-logo", `data:image/png;base64,${logo}`).replaceAll("cid:mappindo-email-landscape", `data:image/png;base64,${artwork}`);
  await writeFile(resolve(output, `${message.type}.html`), html);
  await writeFile(resolve(output, `${message.type}-without-images.html`), html.replace(/<img[^>]*>/g, ""));
  await writeFile(resolve(output, `${message.type}.txt`), mailText(message, origin));
  await sendMail("mail-preview@example.test", { ...message, subject: `[QA sintética · ${message.type}] ${message.subject}` });
}
await writeFile(resolve(output, "index.html"), `<!doctype html><html lang="es"><meta charset="utf-8"><title>Previews de correos Mappindo</title><body style="font:16px system-ui;max-width:900px;margin:40px auto;padding:20px"><h1>Correos transaccionales · QA local</h1><p>9 tipos reales, contenido sintético. Los tokens y referencias de esta galería son deliberadamente inválidos. Para probar enlaces funcionales, usa registro/recuperación en localhost y abre sus mensajes en Mailpit.</p><ul>${messages.map(message => `<li style="margin:16px 0">${message.type}: <a href="${message.type}.html">con imágenes</a> · <a href="${message.type}-without-images.html">sin imágenes</a> · <a href="${message.type}.txt">texto alternativo</a></li>`).join("")}</ul><p>La vista HTML y Mailpit no equivalen a una validación en Gmail, Outlook o iOS.</p></body></html>`);
console.log(`Rendered and sent ${messages.length} synthetic message types to local Mailpit. Previews: work/post-staging/emails/index.html`);
