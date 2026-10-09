import { afterEach, beforeEach, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
const mock = vi.hoisted(() => ({ sendMail: vi.fn(), limit: vi.fn() }));
vi.mock("@/lib/mail", () => ({ sendMail: mock.sendMail }));
vi.mock("@/lib/rate-limit", () => ({ limitPublicRequest: mock.limit }));
import { POST } from "@/app/api/contacto/route";
import { DomainError } from "@/lib/errors";

const origin = "http://localhost:3000";
const valid = { name: "Persona Demo", email: "persona@example.test", reason: "GENERAL", message: "Necesito información sobre un plan." };
function request(body: object, requestOrigin = origin) {
  return new Request(`${origin}/api/contacto`, {
    method: "POST",
    headers: { origin: requestOrigin, "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}
beforeEach(() => {
  vi.stubEnv("APP_ORIGIN", origin);
  vi.stubEnv("MAPPINDO_DEV_ORIGINS", "");
  mock.sendMail.mockReset().mockResolvedValue(undefined);
  mock.limit.mockReset().mockResolvedValue(undefined);
});
afterEach(() => vi.unstubAllEnvs());

it.each([
  ["GENERAL", "contact@mappindo.com", "Consulta general"],
  ["SUPPORT", "contact@mappindo.com", "Soporte"],
  ["PRIVACY_PQR", "contact@mappindo.com", "Privacidad / PQR"],
])("routes %s only to its configured address", async (reason, to, label) => {
  const response = await POST(request({ ...valid, reason }));
  expect(response.status).toBe(200);
  expect(mock.limit).toHaveBeenCalledWith(expect.any(Request), "contact-message", 3, 30);
  expect(mock.sendMail).toHaveBeenCalledOnce();
  expect(mock.sendMail).toHaveBeenCalledWith(to, expect.objectContaining({ subject: `[Mappindo · Contacto] ${label}`, text: expect.stringContaining(valid.message) }), { replyTo: valid.email });
  expect(mock.sendMail.mock.calls[0][1].text).toContain(valid.email);
  expect(mock.sendMail.mock.calls[0][1].text).toContain(valid.name);
});

it("rejects a client recipient or subject and malformed fields", async () => {
  for (const body of [
    { ...valid, to: "other@example.test" },
    { ...valid, subject: "arbitrary" },
    { ...valid, reason: "OTHER" },
    { ...valid, name: "A" },
    { ...valid, email: "invalid" },
    { ...valid, email: "sender@example.test\r\nBcc: other@example.test" },
    { ...valid, email: "sender@example.test,other@example.test" },
    { ...valid, message: "short" },
  ]) expect((await POST(request(body))).status).toBe(422);
  expect(mock.sendMail).not.toHaveBeenCalled();
});

it("rejects an untrusted origin before sending", async () => {
  expect((await POST(request(valid, "https://untrusted.example.test"))).status).toBe(403);
  expect(mock.sendMail).not.toHaveBeenCalled();
  expect(mock.limit).not.toHaveBeenCalled();
});

it("returns the shared rate limit rejection without sending mail", async () => {
  mock.limit.mockRejectedValueOnce(new DomainError("Espera un minuto.", 429));
  const response = await POST(request(valid));
  expect(response.status).toBe(429);
  expect(mock.sendMail).not.toHaveBeenCalled();
});
