import "dotenv/config";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { Client } from "pg";

if (process.env.MAPPINDO_RUN_LOCAL_FLOW !== "1")
  throw Error(
    "Opt in with MAPPINDO_RUN_LOCAL_FLOW=1; uses temporary local fixtures.",
  );
const origin = process.env.APP_ORIGIN;
assert.equal(origin, "http://localhost:3000", "Local development only");
const db = new Client({ connectionString: process.env.DATABASE_URL });
const users = [];
let providerId;
let tourId;
let verificationId;
let documentId;
const nonce = crypto.randomUUID();

async function req(route, { method = "GET", body, cookie } = {}) {
  return fetch(origin + route, {
    method,
    headers: {
      Origin: origin,
      ...(body ? { "Content-Type": "application/json" } : {}),
      ...(cookie ? { Cookie: cookie } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    redirect: "manual",
    signal: AbortSignal.timeout(120000),
  });
}
async function account(label) {
  const email = `flow-${label}-${nonce}@example.test`,
    password =
      process.env.MAPPINDO_REVIEW_HOLD === "1"
        ? "MapTest8"
        : crypto.randomBytes(24).toString("base64url");
  users.push({ email });
  let r = await req("/api/auth/sign-up/email", {
    method: "POST",
    body: {
      email,
      password,
      confirmPassword: password,
      name: `Prueba temporal ${label}`,
      callbackURL: "/login",
    },
  });
  assert.equal(r.status, 200, `register ${label}`);
  const user = (await db.query('SELECT id FROM "User" WHERE email=$1', [email]))
    .rows[0];
  users.at(-1).id = user.id;
  const search = await (
    await fetch(
      "http://localhost:8025/api/v1/search?query=" +
        encodeURIComponent("to:" + email),
    )
  ).json();
  assert.ok(search.messages.length, "Email delivered");
  const mail = await (
    await fetch("http://localhost:8025/api/v1/message/" + search.messages[0].ID)
  ).json();
  const url = mail.Text.match(
    /http:\/\/localhost:3000\/api\/auth\/verify-email[^\s\\]*/,
  )?.[0];
  assert.ok(url, "Verification URL");
  r = await fetch(url, { redirect: "manual" });
  assert.ok([200, 302, 303].includes(r.status));
  r = await req("/api/auth/sign-in/email", {
    method: "POST",
    body: { email, password },
  });
  assert.equal(r.status, 200, "login");
  return {
    id: user.id,
    cookie: r.headers
      .getSetCookie()
      .map((s) => s.split(";")[0])
      .join("; "),
  };
}
try {
  await db.connect();
  const mismatch = await req("/api/auth/sign-up/email", {
    method: "POST",
    body: {
      email: `mismatch-${nonce}@example.test`,
      name: "Mismatch test",
      password: "A-test-password-long",
      confirmPassword: "A-different-password",
    },
  });
  assert.equal(mismatch.status, 422);
  const user = await account("host");
  const covers = ["cartagena", "cocora", "guatape", "tayrona", "tatacoa"];
  const readCover = async () =>
    (
      await db.query(
        'SELECT "coverPresetId", "coverMode" FROM "User" WHERE id=$1',
        [user.id],
      )
    ).rows[0];
  const initialCover = await readCover();
  assert.ok(covers.includes(initialCover.coverPresetId));
  await req("/profile", { cookie: user.cookie });
  assert.deepEqual(await readCover(), initialCover);
  assert.equal(
    (
      await req("/api/profile/cover", {
        method: "POST",
        body: { coverPresetId: "guatape" },
        cookie: user.cookie,
      })
    ).status,
    200,
  );
  assert.equal((await readCover()).coverPresetId, "guatape");
  for (const body of [
    { coverPresetId: "external" },
    { coverPresetId: "tayrona", userId: "other" },
  ])
    assert.equal(
      (
        await req("/api/profile/cover", {
          method: "POST",
          body,
          cookie: user.cookie,
        })
      ).status,
      422,
    );
  for (const kind of ["AVATAR", "COVER", "PHOTO"])
    assert.equal(
      (
        await req("/api/uploads", {
          method: "POST",
          cookie: user.cookie,
          body: {
            kind,
            name: "cover.png",
            mimeType: "image/png",
            description: "Portada de prueba",
            sizeBytes: 4194305,
          },
        })
      ).status,
      422,
    );
  assert.equal(
    (
      await req("/api/uploads", {
        method: "DELETE",
        cookie: user.cookie,
        body: { kind: "COVER" },
      })
    ).status,
    200,
  );
  assert.equal((await readCover()).coverPresetId, "guatape");
  console.log(
    "PASS persistent random cover, selection, input isolation, deletion fallback and backend 4 MB limit",
  );
  const originalAvatar = (
    await db.query('SELECT "avatarPresetId" FROM "User" WHERE id=$1', [user.id])
  ).rows[0].avatarPresetId;
  assert.match(originalAvatar, /^avatar_(0[1-9]|10)$/);
  assert.equal(
    (
      await req("/api/profile/avatar", {
        method: "POST",
        body: { avatarPresetId: "avatar_07" },
        cookie: user.cookie,
      })
    ).status,
    200,
  );
  assert.equal(
    (
      await req("/api/profile/avatar", {
        method: "POST",
        body: { avatarPresetId: "avatar_99" },
        cookie: user.cookie,
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await req("/api/profile/avatar", {
        method: "POST",
        body: { avatarPresetId: "avatar_01", userId: "other" },
        cookie: user.cookie,
      })
    ).status,
    422,
  );
  const refresh = await req("/profile", { cookie: user.cookie });
  assert.equal(refresh.status, 200);
  assert.ok((await refresh.text()).includes("avatar_07"));
  console.log(
    "PASS random persisted avatar, selection, refresh and ownership input guard",
  );
  console.log("PASS registration, email verification and login");
  const denied = await req("/api/tours", {
    method: "POST",
    body: {},
    cookie: user.cookie,
  });
  assert.equal(denied.status, 403, "Nonprovider API denied");
  const page = await req("/provider/experiences/new", { cookie: user.cookie });
  assert.equal(page.status, 307);
  assert.equal(
    new URL(page.headers.get("location"), origin).pathname,
    "/become-provider",
  );
  const onboardingUrl = page.headers.get("location");
  assert.equal(
    new URL(onboardingUrl, origin).searchParams.get("returnTo"),
    "/provider/experiences/new",
  );
  const onboarding = await req(onboardingUrl, { cookie: user.cookie });
  assert.equal(onboarding.status, 200);
  assert.ok((await onboarding.text()).includes("Puedes guardar borradores"));
  const profile = {
    type: "LOCAL_HOST",
    displayName: "Anfitrión de validación temporal",
    city: "Cartagena",
    bio: "",
    languages: ["es", "en"],
  };
  let r = await req("/api/provider", {
    method: "POST",
    body: profile,
    cookie: user.cookie,
  });
  assert.equal(r.status, 200);
  providerId = (await r.json()).id;
  assert.equal(
    (
      await db.query(
        'SELECT count(*)::int AS count FROM "UserRole" WHERE "userId"=$1 AND role=\'PROVIDER\'',
        [user.id],
      )
    ).rows[0].count,
    1,
  );

  console.log(
    "PASS become LOCAL_HOST, optional profile and provider permissions",
  );
  const stops = [
    {
      name: "Torre del Reloj",
      description: "Punto de encuentro de la prueba.",
      latitude: 10.423,
      longitude: -75.549,
      durationMinutes: 20,
    },
    {
      name: "Plaza de la Aduana",
      description: "Segunda parada de la prueba.",
      latitude: 10.422,
      longitude: -75.55,
      durationMinutes: 25,
    },
    {
      name: "Plaza de San Pedro",
      description: "Tercera parada de la prueba.",
      latitude: 10.421,
      longitude: -75.551,
      durationMinutes: 30,
    },
  ];
  let tour = {
    name: `Recorrido de validación ${nonce.slice(0, 8)}`,
    city: "Cartagena",
    area: "Centro histórico",
    categoryId: "culture",
    description: "Recorrido temporal de prueba.",
    durationMinutes: 90,
    priceCop: 85000,
    minGuests: 1,
    maxGuests: 6,
    languages: ["es", "en"],
    includes: "Acompañamiento durante el recorrido.",
    excludes: "Comidas y transporte.",
    recommendations: "Lleva agua y protección solar.",
    cancellationPolicy: "No reservable.",
    stops,
  };
  r = await req("/api/tours", {
    method: "POST",
    body: {
      ...tour,
      description: "",
      priceCop: 0,
      includes: "",
      excludes: "",
      cancellationPolicy: "",
      stops: [],
    },
    cookie: user.cookie,
  });
  assert.equal(r.status, 201);
  tourId = (await r.json()).id;
  assert.equal(
    (await db.query('SELECT "priceCop" FROM "Tour" WHERE id=$1', [tourId]))
      .rows[0].priceCop,
    0,
  );
  const incompletePublish = await req(`/api/tours/${tourId}`, {
    method: "PATCH",
    body: { status: "PUBLISHED" },
    cookie: user.cookie,
  });
  assert.ok(
    incompletePublish.status >= 400,
    "Incomplete drafts cannot publish",
  );
  r = await req(`/api/tours/${tourId}`, {
    method: "PUT",
    body: tour,
    cookie: user.cookie,
  });
  assert.equal(r.status, 200, "Complete the same draft without duplication");
  // Metadata fixture only: this suite does not claim to validate R2 uploads.
  await db.query(
    'INSERT INTO "TourImage" (id,"tourId","objectKey",alt,position) VALUES ($1,$2,$3,$4,0)',
    [
      crypto.randomUUID(),
      tourId,
      `test-fixtures/${nonce}.webp`,
      "Temporary test image",
    ],
  );
  let stored = (await db.query('SELECT * FROM "Tour" WHERE id=$1', [tourId]))
    .rows[0];
  const url = `/experiences/${stored.citySlug}/${stored.slug}`;
  assert.equal(stored.status, "DRAFT");
  assert.equal((await req(url)).status, 404);
  let rows = (
    await db.query(
      'SELECT position,name FROM "TourStop" WHERE "tourId"=$1 ORDER BY position',
      [tourId],
    )
  ).rows;
  assert.deepEqual(
    rows.map((s) => s.position),
    [0, 1, 2],
  );
  tour = { ...tour, stops: [stops[0], stops[2], stops[1]] };
  r = await req(`/api/tours/${tourId}`, {
    method: "PUT",
    body: tour,
    cookie: user.cookie,
  });
  assert.equal(r.status, 200);
  rows = (
    await db.query(
      'SELECT position,name FROM "TourStop" WHERE "tourId"=$1 ORDER BY position',
      [tourId],
    )
  ).rows;
  assert.equal(rows[1].name, stops[2].name);
  const deniedPublish = await req(`/api/tours/${tourId}`, {
    method: "PATCH",
    body: { status: "PUBLISHED" },
    cookie: user.cookie,
  });
  assert.equal(deniedPublish.status, 400, "Unverified publication denied");
  console.log("PASS draft, three ordered stops, edit and private draft URL");
  const reviewer = await account("reviewer");
  r = await req(`/api/tours/${tourId}`, {
    method: "PUT",
    body: tour,
    cookie: reviewer.cookie,
  });
  assert.equal(r.status, 403, "Non-owner/nonprovider denied");
  await db.query(
    'INSERT INTO "UserRole" ("userId",role) VALUES ($1,\'ADMIN\')',
    [reviewer.id],
  );
  verificationId = (
    await db.query(
      'SELECT id FROM "ProviderVerification" WHERE "providerId"=$1 AND kind=\'IDENTITY\'',
      [providerId],
    )
  ).rows[0].id;
  await db.query(
    "UPDATE \"ProviderVerification\" SET status='PENDING' WHERE id=$1",
    [verificationId],
  );
  documentId = crypto.randomUUID();
  await db.query(
    'INSERT INTO "VerificationDocument" (id,"verificationId","objectKey","mimeType","sizeBytes") VALUES ($1,$2,$3,\'application/pdf\',1)',
    [documentId, verificationId, `test-fixtures/${nonce}.pdf`],
  );
  assert.equal(
    (await req(`/api/admin/documents/${documentId}`, { cookie: user.cookie }))
      .status,
    403,
  );
  assert.equal((await req(`/api/admin/documents/${documentId}`)).status, 401);
  r = await req(`/api/admin/verifications/${verificationId}`, {
    method: "POST",
    body: {
      status: "APPROVED",
      note: "Prueba automatizada: documento ficticio, no valida identidad real.",
    },
    cookie: reviewer.cookie,
  });
  assert.equal(r.status, 200);
  r = await req(`/api/tours/${tourId}`, {
    method: "PATCH",
    body: { status: "PUBLISHED" },
    cookie: user.cookie,
  });
  assert.equal(r.status, 200);
  r = await req(url);
  assert.equal(r.status, 200);
  let html = await r.text();
  assert.ok(html.includes(tour.name));
  assert.ok(html.includes(stops[2].name));
  assert.ok(html.includes(profile.displayName));
  const hostPage = await req(`/hosts/${providerId}`);
  assert.equal(hostPage.status, 200);
  assert.ok((await hostPage.text()).includes("avatar_07_camera_young_man.png"));
  console.log(
    "PASS real admin approval fixture, publication and public tour/profile",
  );
  if (process.env.MAPPINDO_CHECK_HOME === "1") {
    r = await req("/?destination=Cartagena");
    assert.equal(r.status, 200);
    html = await r.text();
    assert.ok(html.includes(tour.name), "Published tour on home");
    assert.ok(
      html.includes(`href="${url}"`),
      "Card links to real public detail",
    );
    const card = await req(url);
    assert.equal(card.status, 200);
    console.log("PASS published tour on home and card destination");
    r = await req(
      "/?destination=Cartagena&category=coffee&q=" +
        encodeURIComponent(tour.name),
    );
    assert.ok(
      !(await r.text()).includes(`href="${url}"`),
      "Category filter excludes other categories",
    );
  }
  if (process.env.MAPPINDO_REVIEW_HOLD === "1") {
    const signal = ".next/flow-reviewed";
    if (fs.existsSync(signal)) fs.unlinkSync(signal);
    console.log("Browser review fixture:", url);
    console.log("Temporary browser login:", `flow-host-${nonce}@example.test`);
    const end = Date.now() + 600000;
    while (!fs.existsSync(signal) && Date.now() < end)
      await new Promise((resolve) => setTimeout(resolve, 1000));
    if (fs.existsSync(signal)) fs.unlinkSync(signal);
  }
  if (process.env.MAPPINDO_REVIEW_HOLD === "1") {
    const login = await req("/api/auth/sign-in/email", {
      method: "POST",
      body: { email: `flow-host-${nonce}@example.test`, password: "MapTest8" },
    });
    assert.equal(login.status, 200);
    user.cookie = login.headers
      .getSetCookie()
      .map((s) => s.split(";")[0])
      .join("; ");
  }
  r = await req(`/api/tours/${tourId}`, {
    method: "PATCH",
    body: { status: "PAUSED" },
    cookie: user.cookie,
  });
  assert.equal(r.status, 200);
  assert.equal((await req(url)).status, 404);
  if (process.env.MAPPINDO_CHECK_HOME === "1") {
    html = await (await req("/?destination=Cartagena")).text();
    assert.ok(!html.includes(`href="${url}"`), "Paused tour hidden on home");
  }
  console.log("PASS pause hides public experience");
} catch (error) {
  console.error("FAIL", error.message);
  process.exitCode = 1;
} finally {
  if (tourId) await db.query('DELETE FROM "Tour" WHERE id=$1', [tourId]);
  if (verificationId)
    await db.query('DELETE FROM "AdminAction" WHERE "targetId"=$1', [
      verificationId,
    ]);
  if (documentId)
    await db.query('DELETE FROM "VerificationDocument" WHERE id=$1', [
      documentId,
    ]);
  if (providerId) {
    await db.query('DELETE FROM "ProviderVerification" WHERE "providerId"=$1', [
      providerId,
    ]);
    await db.query('DELETE FROM "ProviderProfile" WHERE id=$1', [providerId]);
  }
  for (const u of users)
    await db.query('DELETE FROM "UploadIntent" WHERE "ownerId"=$1', [
      u.id ?? "",
    ]);
  for (const u of users)
    await db.query('DELETE FROM "User" WHERE email=$1', [u.email]);
  await db.end();
  console.log("Temporary fixtures removed; no saleable test tours retained.");
}
