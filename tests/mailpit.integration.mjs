import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";

// Opt-in local SMTP integration. Never send to a real transport or purge Mailpit.
const origin = "http://localhost:3000";
const mailpit = "http://localhost:8025";
const db = new URL(process.env.DATABASE_URL || "invalid:");
assert.equal(process.env.NODE_ENV, "development");
assert.equal(process.env.APP_ORIGIN, origin);
assert.ok(["localhost", "127.0.0.1"].includes(db.hostname));
assert.equal(db.pathname, "/mappindo_poststaging_qa_20260929_01");
assert.ok(["localhost", "127.0.0.1"].includes(process.env.SMTP_HOST));
assert.equal(process.env.SMTP_PORT, "1025");
assert.ok(!process.env.SMTP_USER && !process.env.SMTP_PASSWORD);
assert.notEqual(process.env.SMTP_SECURE, "true");
assert.equal(process.env.EMAIL_FROM, "Mappindo QA <qa@example.test>");
const get = async path => {
  const response = await fetch(`${mailpit}${path}`, { signal: AbortSignal.timeout(10000) });
  assert.equal(response.status, 200);
  return response.json();
};
const list = () => get("/api/v1/messages?limit=100");
assert.equal((await fetch(`${origin}/api/ready`)).status, 200);
const before = new Set((await list()).messages.map(item => item.ID));
const preview = spawnSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "tools/preview-transactional-mail.ts"], {
  env: process.env, stdio: "inherit", windowsHide: true, timeout: 120000,
});
assert.equal(preview.status, 0, "Nine local templates must send successfully");
const previews = (await list()).messages.filter(item => !before.has(item.ID) && item.Subject.startsWith("[QA sintética · "));
assert.equal(previews.length, 9);
assert.equal(new Set(previews.map(item => item.Subject)).size, 9);
for (const item of previews) {
  const detail = await get(`/api/v1/message/${item.ID}`);
  assert.equal(detail.From.Address, "qa@example.test");
  assert.deepEqual(detail.To.map(to => to.Address), ["mail-preview@example.test"]);
  assert.ok(detail.Text && detail.HTML.includes("prefers-color-scheme:dark"));
  assert.ok(detail.HTML.includes("cid:mappindo-logo"));
  assert.ok(detail.Inline.some(attachment => attachment.ContentID === "mappindo-logo"));
}
const marker = `synthetic-mail-${randomUUID()}`;
const replyTo = "visitor@example.test";
for (const reason of ["GENERAL", "SUPPORT", "PRIVACY_PQR"]) {
  const response = await fetch(`${origin}/api/contacto`, {
    method: "POST", headers: { "content-type": "application/json", origin },
    body: JSON.stringify({ reason, name: "Persona QA", email: replyTo, message: `${marker} ${reason}: prueba local sin datos personales.` }),
    signal: AbortSignal.timeout(15000),
  });
  assert.equal(response.status, 200, "Contact route must succeed; do not bypass a rate limit on rerun");
}
const delivered = [];
for (const item of (await list()).messages.filter(item => !before.has(item.ID) && item.Subject.startsWith("[Mappindo · Contacto]"))) {
  const detail = await get(`/api/v1/message/${item.ID}`);
  if (!detail.Text.includes(marker)) continue;
  assert.deepEqual(detail.To.map(to => to.Address), ["contact@mappindo.com"]);
  assert.deepEqual(detail.ReplyTo.map(to => to.Address), [replyTo]);
  assert.equal(detail.From.Address, "qa@example.test");
  delivered.push(detail.Subject);
}
assert.equal(new Set(delivered).size, 3);
console.log("Mailpit PASS: 9 distinct template messages + 3 real contact categories; confirmed mailbox and validated Reply-To. Existing messages retained.");
