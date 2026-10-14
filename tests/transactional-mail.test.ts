import { beforeEach, expect, it, vi } from "vitest";
import {
  authenticationMail,
  bookingMail,
  contactMail,
  mailText,
  mailTypes,
  validatedMailAction,
  type TransactionalMail,
} from "@/lib/mail-content";
import { mailTemplate } from "@/lib/mail-template";
import sharp from "sharp";

vi.mock("server-only", () => ({}));
const transport = vi.hoisted(() => ({
  sendMail: vi
    .fn<(message: unknown) => Promise<void>>()
    .mockResolvedValue(undefined),
}));
vi.mock("nodemailer", () => ({
  default: { createTransport: () => transport },
}));
vi.mock("@/lib/env", () => ({
  env: () => ({
    APP_ORIGIN: "https://mappindo.test",
    SMTP_HOST: "localhost",
    SMTP_PORT: 1025,
    EMAIL_FROM: "Mappindo <qa@example.test>",
  }),
}));
import { sendMail } from "@/lib/mail";

const origin = "https://mappindo.test";
it("keeps both official logo variants opaque, equally sized and dark-mode selectable", async () => {
  const light = await sharp("public/brand/logo-email-light.png").metadata();
  const dark = await sharp("public/brand/logo-email-dark.png").metadata();
  expect([light.width, light.height]).toEqual([dark.width, dark.height]);
  expect(light.hasAlpha).toBe(false);
  expect(dark.hasAlpha).toBe(false);
  const html = mailTemplate(authenticationMail("password-reset", `${origin}/api/auth/reset-password/synthetic`), origin);
  expect(html).toContain('cid:mappindo-logo-dark');
  expect(html).toContain('.mail-logo-dark { display:block !important');
  expect(html).toContain('[data-ogsc] .mail-logo-light { display:none !important');
});
const messages: TransactionalMail[] = [
  authenticationMail(
    "verification",
    `${origin}/api/auth/verify-email?token=synthetic&callbackURL=%2Femail-verified`,
  ),
  authenticationMail(
    "password-reset",
    `${origin}/api/auth/reset-password/synthetic?callbackURL=%2Freset-password`,
  ),
  ...[false, true].flatMap((cancelled) =>
    [false, true].map((creator) =>
      bookingMail({
        cancelled,
        creator,
        details:
          "Plan <script>alert(1)</script>\n29 septiembre · 2 personas\nEntrada principal",
        url: `${origin}${creator ? "/provider/bookings" : "/bookings/synthetic"}`,
      }),
    ),
  ),
  ...(["GENERAL", "SUPPORT", "PRIVACY_PQR"] as const).map((reason) =>
    contactMail(
      {
        reason,
        name: 'Persona <img src="x">',
        email: "qa@example.test",
        message: 'Mensaje "de prueba" & solicitud',
      },
      reason,
    ),
  ),
];

beforeEach(() => transport.sendMail.mockClear());

it("uses the validated sender as Reply-To without changing the transactional From", async () => {
  await sendMail("contact@mappindo.com", messages[6], { replyTo: "person@example.test" });
  expect(transport.sendMail).toHaveBeenCalledWith(expect.objectContaining({
    from: "Mappindo <qa@example.test>", to: "contact@mappindo.com", replyTo: "person@example.test",
  }));
});

it.each(["person@example.test\r\nBcc: other@example.test", "person@example.test,other@example.test", "Name <person@example.test>", "not-an-address"])("rejects invalid Reply-To %s before SMTP", async replyTo => {
  await expect(sendMail("contact@mappindo.com", messages[6], { replyTo })).rejects.toThrow();
  expect(transport.sendMail).not.toHaveBeenCalled();
});

it("preserves the PQR acronym in the privacy email heading", () => {
  const message = contactMail(
    {
      reason: "PRIVACY_PQR",
      name: "Persona QA",
      email: "qa@example.test",
      message: "Consulta sintética de privacidad.",
    },
    "Privacidad / PQR",
  );
  expect(message.title).toBe("Nuevo mensaje: privacidad / PQR.");
  expect(mailTemplate(message, origin)).toContain(
    "Nuevo mensaje: privacidad / PQR.",
  );
});

it("covers every real sender with an explicit type independent of its subject", () => {
  expect(new Set(messages.map((message) => message.type))).toEqual(
    new Set(mailTypes),
  );
  const message = {
    ...messages[0],
    subject: "Recupera un título editorial diferente",
  };
  const html = mailTemplate(message, origin);
  expect(html).toContain("Verificar mi correo");
  expect(html).not.toContain("Crear nueva contraseña");
});

it.each(messages)(
  "renders $type as escaped HTML and complete plain text",
  async (message) => {
    await sendMail("synthetic@example.test", message);
    const output = transport.sendMail.mock.calls[0][0] as unknown as {
      html: string;
      text: string;
      attachments: { cid: string }[];
    };
    expect(output.html).toContain('role="presentation"');
    expect(output.html).not.toContain("<script>");
    expect(output.html).not.toContain('<img src="x">');
    expect(output.html).toContain("Places are better with people");
    expect(output.html).not.toContain("Conoce la ciudad con alguien");
    expect(output.html).not.toContain("Este mensaje está relacionado");
    expect(output.text).toBe(mailText(message, origin));
    expect(
      output.text.endsWith("Mappindo\nPlaces are better with people"),
    ).toBe(true);
    expect(output.attachments.map((attachment) => attachment.cid)).toEqual([
      "mappindo-logo",
      "mappindo-logo-dark",
    ]);
    expect(output.html).toContain('name="color-scheme" content="light dark"');
    expect(output.html).toContain("prefers-color-scheme:dark");
    expect(output.html).not.toContain("cid:mappindo-email-landscape");
    const withoutImages = output.html.replace(/<img[^>]*>/g, "");
    expect(withoutImages).toContain("<h1");
    if (message.action) {
      expect(output.text).toContain(message.action.url);
      expect(withoutImages).toContain(message.action.label);
      expect(output.html.match(/<a /g)).toHaveLength(2);
    } else expect(output.html).not.toContain("<a ");
  },
);

it.each([
  "javascript:alert(1)",
  "data:text/html,bad",
  "https://evil.test/path",
  "https://mappindo.test.evil.test/path",
  "https://user:pass@mappindo.test/path",
  "http://mappindo.test/path",
  "/relative",
  "https://mappindo.test/\nsecret",
])("refuses the invalid email action %s before sending", async (url) => {
  const message = authenticationMail("verification", url);
  expect(validatedMailAction(message.action, origin)).toBeUndefined();
  await expect(sendMail("synthetic@example.test", message)).rejects.toThrow(
    "Invalid transactional email action",
  );
  expect(transport.sendMail).not.toHaveBeenCalled();
});

it("accepts HTTP only for a matching localhost origin", () => {
  expect(
    validatedMailAction(
      { label: "Entrar", url: "http://localhost:3000/profile" },
      "http://localhost:3000",
    )?.url,
  ).toBe("http://localhost:3000/profile");
  expect(
    validatedMailAction(
      { label: "Entrar", url: "http://localhost:4000/profile" },
      "http://localhost:3000",
    ),
  ).toBeUndefined();
});

it("states operational status first without asserting a charge or refund", () => {
  for (const message of messages.filter((message) =>
    message.type.startsWith("booking-"),
  )) {
    expect(message.title.toLowerCase()).toContain(
      message.type.includes("cancelled") ? "cancelada" : "confirmada",
    );
    expect(message.text).toContain("No se ha realizado ningún cobro online.");
    expect(message.text).not.toMatch(/reembolso|pago realizado/i);
  }
});

it("includes a hidden escaped preheader and a readable text CTA independent of images", () => {
  const message = {
    ...messages[0],
    text: "Resumen <script> & aviso.\n\nSegundo párrafo.",
  };
  const html = mailTemplate(message, origin);
  expect(html).toContain('aria-hidden="true"');
  expect(html).toContain("mso-hide:all");
  expect(html).toContain("Resumen &lt;script&gt; &amp; aviso.");
  expect(html).toContain('class="mail-brand"');
  expect(html).not.toContain('cellpadding="12"');
  expect(html).toContain(
    "background-color:#00cbd3 !important; color:#142b29 !important",
  );
  expect(html).toContain("[data-ogsc] .mail-copy");
  expect(html).toContain("También puedes abrir este enlace:");
});
