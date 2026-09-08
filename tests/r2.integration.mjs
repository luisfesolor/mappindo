import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import sharp from "sharp";
import { Client } from "pg";
import {
  S3Client,
  DeleteObjectCommand,
  HeadObjectCommand,
} from "@aws-sdk/client-s3";
if (
  process.env.MAPPINDO_R2_TEST !== "1" ||
  process.env.APP_ORIGIN !== "http://localhost:3000"
)
  throw Error("Use MAPPINDO_R2_TEST=1 against local development only.");
const required = [
  "S3_ENDPOINT",
  "S3_REGION",
  "S3_ACCESS_KEY_ID",
  "S3_SECRET_ACCESS_KEY",
  "S3_PUBLIC_BUCKET",
  "S3_PRIVATE_BUCKET",
  "S3_PUBLIC_ORIGIN",
];
if (required.some((k) => !process.env[k])) {
  console.log(
    "BLOCKED: R2 configuration missing. No upload test was executed.",
  );
  process.exit(2);
}
const db = new Client({ connectionString: process.env.DATABASE_URL });
const origin = process.env.APP_ORIGIN;
const nonce = crypto.randomUUID();
const email = `r2-test-${nonce}@example.test`;
const password = crypto.randomBytes(24).toString("base64url");
let userId, providerId, tourId;
const intents = [];
const storage = new S3Client({
  endpoint: process.env.S3_ENDPOINT,
  region: process.env.S3_REGION,
  credentials: {
    accessKeyId: process.env.S3_ACCESS_KEY_ID,
    secretAccessKey: process.env.S3_SECRET_ACCESS_KEY,
  },
  forcePathStyle: true,
  requestChecksumCalculation: "WHEN_REQUIRED",
});
async function request(route, method = "GET", body, cookie) {
  return fetch(origin + route, {
    method,
    headers: {
      Origin: origin,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: "manual",
    signal: AbortSignal.timeout(30000),
  });
}
async function upload(kind, bytes, cookie) {
  let r = await request(
    "/api/uploads",
    "POST",
    {
      kind,
      name: "test.png",
      mimeType: "image/png",
      sizeBytes: bytes.length,
      description: "Archivo sintético de prueba R2",
    },
    cookie,
  );
  assert.equal(r.status, 200, "Upload intent");
  const intent = await r.json();
  intents.push(intent.id);
  r = await fetch(intent.url, {
    method: "PUT",
    headers: { "Content-Type": "image/png" },
    body: bytes,
    signal: AbortSignal.timeout(30000),
  });
  assert.equal(r.status, 200, "R2 PUT");
  r = await request(
    `/api/uploads/${intent.id}/complete`,
    "POST",
    undefined,
    cookie,
  );
  assert.equal(r.status, 200, "Complete upload");
  return { id: intent.id, ...(await r.json()) };
}
try {
  await db.connect();
  let r = await request("/api/auth/sign-up/email", "POST", {
    email,
    password,
    confirmPassword: password,
    name: "Prueba R2 temporal",
    callbackURL: "/login",
  });
  assert.equal(r.status, 200);
  userId = (await db.query('SELECT id FROM "User" WHERE email=$1', [email]))
    .rows[0].id;
  const search = await (
    await fetch(
      "http://localhost:8025/api/v1/search?query=" +
        encodeURIComponent("to:" + email),
    )
  ).json();
  const mail = await (
    await fetch("http://localhost:8025/api/v1/message/" + search.messages[0].ID)
  ).json();
  const url = mail.Text.match(
    /http:\/\/localhost:3000\/api\/auth\/verify-email[^\s\\]*/,
  )[0];
  await fetch(url, { redirect: "manual" });
  r = await request("/api/auth/sign-in/email", "POST", { email, password });
  assert.equal(r.status, 200);
  const cookie = r.headers
    .getSetCookie()
    .map((s) => s.split(";")[0])
    .join("; ");
  r = await request(
    "/api/provider",
    "POST",
    {
      type: "LOCAL_HOST",
      displayName: "Prueba temporal R2",
      city: "Bogotá",
      bio: "",
      languages: ["es"],
    },
    cookie,
  );
  assert.equal(r.status, 200);
  providerId = (await r.json()).id;
  const png = await sharp({
    create: { width: 80, height: 80, channels: 3, background: "#007c79" },
  })
    .png()
    .toBuffer();
  const first = await upload("AVATAR", png, cookie);
  assert.ok(first.url);
  assert.equal((await fetch(first.url)).status, 200, "Public avatar");
  const old = (
    await db.query('SELECT "photoKey" FROM "ProviderProfile" WHERE id=$1', [
      providerId,
    ])
  ).rows[0].photoKey;
  await upload("AVATAR", png, cookie);
  const current = (
    await db.query('SELECT "photoKey" FROM "ProviderProfile" WHERE id=$1', [
      providerId,
    ])
  ).rows[0].photoKey;
  assert.notEqual(old, current, "Avatar replaced");
  await assert.rejects(
    storage.send(
      new HeadObjectCommand({ Bucket: process.env.S3_PUBLIC_BUCKET, Key: old }),
    ),
  );
  console.log("PASS real R2 avatar upload, public read and replacement");
  const cover = await upload("PHOTO", png, cookie);
  const stop = {
    name: "Encuentro de prueba",
    description: "Parada temporal.",
    latitude: 4.7,
    longitude: -74.1,
    durationMinutes: 15,
  };
  r = await request(
    "/api/tours",
    "POST",
    {
      name: "Prueba temporal de portada R2",
      city: "Bogotá",
      area: "Centro",
      categoryId: "culture",
      coverUploadId: cover.id,
      description:
        "Experiencia temporal exclusivamente para validar la carga de portada con almacenamiento real; no es una oferta comercial.",
      durationMinutes: 120,
      priceCop: 200000,
      minGuests: 3,
      maxGuests: 8,
      languages: ["es"],
      includes: "Recorrido",
      excludes: "Transporte",
      recommendations: "Agua",
      cancellationPolicy:
        "Esta experiencia es una prueba y no admite reservas.",
      stops: [stop],
    },
    cookie,
  );
  assert.equal(r.status, 201);
  tourId = (await r.json()).id;
  const img = (
    await db.query('SELECT "objectKey" FROM "TourImage" WHERE "tourId"=$1', [
      tourId,
    ])
  ).rows[0];
  assert.ok(img.objectKey);
  console.log("PASS R2 cover linked to tour, numeric COP/duration/capacity");
  const document = await upload("IDENTITY", png, cookie);
  assert.equal(document.url, undefined, "No public document URL");
  const doc = (
    await db.query(
      'SELECT d.id,d."objectKey",v.status FROM "VerificationDocument" d JOIN "ProviderVerification" v ON v.id=d."verificationId" WHERE v."providerId"=$1',
      [providerId],
    )
  ).rows[0];
  assert.equal(doc.status, "PENDING");
  assert.equal((await request(`/api/admin/documents/${doc.id}`)).status, 401);
  assert.equal(
    (await request(`/api/admin/documents/${doc.id}`, "GET", undefined, cookie))
      .status,
    403,
  );
  await assert.rejects(
    storage.send(
      new HeadObjectCommand({
        Bucket: process.env.S3_PUBLIC_BUCKET,
        Key: doc.objectKey,
      }),
    ),
  );
  await db.query(
    'INSERT INTO "UserRole" ("userId",role) VALUES ($1,\'ADMIN\')',
    [userId],
  );
  r = await request(`/api/admin/documents/${doc.id}`, "GET", undefined, cookie);
  assert.equal(r.status, 302);
  const signed = new URL(r.headers.get("location"));
  assert.equal(signed.searchParams.get("X-Amz-Expires"), "60");
  assert.equal((await fetch(signed)).status, 200);
  console.log(
    "PASS private document, pending state, access guards and 60-second admin download",
  );
  r = await request("/api/uploads", "DELETE", { kind: "AVATAR" }, cookie);
  assert.equal(r.status, 200);
  assert.equal(
    (
      await db.query('SELECT "photoKey" FROM "ProviderProfile" WHERE id=$1', [
        providerId,
      ])
    ).rows[0].photoKey,
    null,
  );
  console.log("PASS remove avatar");
} catch (error) {
  console.error("FAIL R2 validation:", error.name);
  process.exitCode = 1;
} finally {
  if (userId) {
    const assets = (
      await db.query('SELECT * FROM "UploadIntent" WHERE "ownerId"=$1', [
        userId,
      ])
    ).rows;
    for (const asset of assets) {
      for (const [key, bucket] of [
        [asset.temporaryKey, process.env.S3_PRIVATE_BUCKET],
        [
          asset.objectKey,
          ["IDENTITY", "PROFESSIONAL"].includes(asset.kind)
            ? process.env.S3_PRIVATE_BUCKET
            : process.env.S3_PUBLIC_BUCKET,
        ],
      ])
        if (key)
          await storage.send(
            new DeleteObjectCommand({ Bucket: bucket, Key: key }),
          );
    }
    await db.query('DELETE FROM "UploadIntent" WHERE "ownerId"=$1', [userId]);
    if (tourId) await db.query('DELETE FROM "Tour" WHERE id=$1', [tourId]);
    await db.query('DELETE FROM "AdminAction" WHERE "actorId"=$1', [userId]);
    if (providerId) {
      await db.query(
        'DELETE FROM "VerificationDocument" WHERE "verificationId" IN (SELECT id FROM "ProviderVerification" WHERE "providerId"=$1)',
        [providerId],
      );
      await db.query(
        'DELETE FROM "ProviderVerification" WHERE "providerId"=$1',
        [providerId],
      );
      await db.query('DELETE FROM "ProviderProfile" WHERE id=$1', [providerId]);
    }
    await db.query('DELETE FROM "User" WHERE id=$1', [userId]);
  }
  await db.end();
  storage.destroy();
  console.log("Temporary R2 fixtures removed.");
}
