// Run after an actual Mappindo build without APP_ORIGIN:
// node tests/indexing-build.integration.mjs <build-flag: 0|1> [isolated-build-directory]
// Reads the emitted manifests and boots the standalone artifact, as Docker does.
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { cp, readFile } from "node:fs/promises";
import { createServer } from "node:net";
import { join, relative, resolve } from "node:path";
import { setTimeout as delay } from "node:timers/promises";

const flag = process.argv[2];
assert.ok(["0", "1"].includes(flag), "Specify the actual build flag: 0 or 1");
const directory = resolve(process.argv[3] || ".");
const manifest = JSON.parse(
  await readFile(join(directory, ".next/routes-manifest.json"), "utf8"),
);
const required = JSON.parse(
  await readFile(join(directory, ".next/required-server-files.json"), "utf8"),
);
const noindex = "noindex, nofollow, noarchive";
function robotsHeader(rule) {
  return rule.headers.find(
    (header) => header.key.toLowerCase() === "x-robots-tag",
  )?.value;
}
function verifyRules(rules) {
  const global = rules.find((rule) => rule.source === "/(.*)");
  assert.ok(global, "Missing global security header rule");
  assert.equal(
    robotsHeader(global),
    flag === "1" ? noindex : undefined,
    "Global noindex must depend only on the build flag",
  );
  for (const source of ["/admin/:path*", "/api/admin/:path*", "/api/:path*", "/profile/:path*", "/saved/:path*", "/bookings/:path*", "/provider/:path*", "/login/:path*", "/register/:path*", "/account/:path*", "/reset-password/:path*"]) {
    assert.equal(
      robotsHeader(rules.find((rule) => rule.source === source)),
      noindex,
      `${source} must stay noindex`,
    );
  }
}
verifyRules(manifest.headers);

// Standalone tracing can nest the app under the repository root (notably in local copies).
const standalone = join(
  directory,
  ".next/standalone",
  relative(required.config.outputFileTracingRoot, required.appDir),
);
const standaloneManifest = JSON.parse(
  await readFile(join(standalone, ".next/routes-manifest.json"), "utf8"),
);
verifyRules(standaloneManifest.headers);
await cp(join(directory, "public"), join(standalone, "public"), {
  recursive: true,
});
await cp(join(directory, ".next/static"), join(standalone, ".next/static"), {
  recursive: true,
});

// Read-only HTTP checks; no migrations, seeds, email or remote storage.
// Fail closed if an inherited database happens to point outside local QA/CI.
if (process.env.DATABASE_URL) {
  const database = new URL(process.env.DATABASE_URL);
  assert.ok(
    ["localhost", "127.0.0.1", "::1", "[::1]"].includes(database.hostname),
    "Only a local QA/CI database may be inherited",
  );
}
async function availablePort() {
  const socket = createServer();
  await new Promise((resolve, reject) => {
    socket.once("error", reject);
    socket.listen(0, "127.0.0.1", resolve);
  });
  const port = socket.address().port;
  await new Promise((resolve, reject) =>
    socket.close((error) => (error ? reject(error) : resolve())),
  );
  return port;
}
const cases =
  flag === "0"
    ? [
        {
          name: "production",
          origin: "https://mappindo.com",
          runtimeFlag: "0",
          runtimeIndex: true,
        },
        {
          name: "production-www",
          origin: "https://www.mappindo.com",
          runtimeFlag: "0",
          runtimeIndex: true,
        },
        {
          name: "staging-runtime",
          origin: "https://staging.mappindo.com",
          runtimeFlag: "0",
          runtimeIndex: false,
        },
        {
          name: "preview-runtime",
          origin: "https://preview.example.test",
          runtimeFlag: "0",
          runtimeIndex: false,
        },
        {
          name: "local-runtime",
          origin: "http://localhost:3000",
          runtimeFlag: "0",
          runtimeIndex: false,
        },
        {
          name: "missing-origin-runtime",
          runtimeFlag: "0",
          runtimeIndex: false,
        },
        {
          name: "explicit-runtime-noindex",
          origin: "https://mappindo.com",
          runtimeFlag: "1",
          runtimeIndex: false,
        },
      ]
    : [
        {
          name: "staging",
          origin: "https://staging.mappindo.com",
          runtimeFlag: "1",
          runtimeIndex: false,
        },
        // Demonstrates why a staging artifact must be rebuilt before promotion to production.
        {
          name: "staging-artifact-public-runtime",
          origin: "https://mappindo.com",
          runtimeFlag: "0",
          runtimeIndex: true,
        },
      ];
const results = [];
for (const scenario of cases) {
  const port = await availablePort();
  const env = {
    ...process.env,
    NODE_ENV: "production",
    HOSTNAME: "127.0.0.1",
    PORT: String(port),
    MAPPINDO_NOINDEX: scenario.runtimeFlag,
    NEXT_TELEMETRY_DISABLED: "1",
    BETTER_AUTH_SECRET: randomBytes(32).toString("hex"),
    MAPPINDO_PROXY_SECRET: randomBytes(32).toString("hex"),
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: "1025",
    SMTP_USER: "",
    SMTP_PASS: "",
    SMTP_PASSWORD: "",
    EMAIL_FROM: "Mappindo indexing QA <qa@example.test>",
    S3_ENDPOINT: "",
    S3_ACCESS_KEY_ID: "",
    S3_SECRET_ACCESS_KEY: "",
    S3_PUBLIC_BUCKET: "",
    S3_PRIVATE_BUCKET: "",
  };
  delete env.APP_ORIGIN;
  delete env.BETTER_AUTH_URL;
  if (scenario.origin) {
    env.APP_ORIGIN = scenario.origin;
    env.BETTER_AUTH_URL = scenario.origin;
  }
  const child = spawn(process.execPath, [join(standalone, "server.js")], {
    cwd: standalone,
    env,
    windowsHide: true,
    stdio: "ignore",
  });
  const exited = new Promise((resolve, reject) => {
    child.once("error", reject);
    child.once("exit", resolve);
  });
  const base = `http://127.0.0.1:${port}`;
  try {
    let response;
    for (let attempt = 0; attempt < 100; attempt++) {
      assert.equal(
        child.exitCode,
        null,
        "Standalone server exited before becoming ready",
      );
      try {
        response = await fetch(`${base}/robots.txt`, {
          signal: AbortSignal.timeout(3000),
        });
        break;
      } catch {
        await delay(200);
      }
    }
    assert.ok(response, "Standalone server did not become ready");
    assert.equal(response.status, 200, `${scenario.name}: robots HTTP status`);
    const header = response.headers.get("x-robots-tag");
    const expected = flag === "1" || !scenario.runtimeIndex ? noindex : null;
    assert.equal(
      header,
      expected,
      `${scenario.name}: effective HTML-route header`,
    );
    assert.ok(
      response.headers.get("content-security-policy"),
      `${scenario.name}: runtime proxy executed`,
    );
    const text = await response.text();
    assert.equal(
      /^Disallow: \/\s*$/m.test(text),
      !scenario.runtimeIndex,
      `${scenario.name}: runtime robots policy`,
    );
    const asset = await fetch(`${base}/brand/logo-email.png`, {
      signal: AbortSignal.timeout(5000),
    });
    assert.equal(
      asset.status,
      200,
      `${scenario.name}: static asset HTTP status`,
    );
    assert.equal(
      asset.headers.get("x-robots-tag"),
      flag === "1" ? noindex : null,
      `${scenario.name}: effective static header outside proxy`,
    );
    await asset.arrayBuffer();
    let pageHeader;
    if (scenario.origin?.startsWith("https:")) {
      const page = await fetch(`${base}/contacto`, {
        signal: AbortSignal.timeout(15000),
      });
      assert.equal(
        page.status,
        200,
        `${scenario.name}: public page HTTP status`,
      );
      pageHeader = page.headers.get("x-robots-tag");
      assert.equal(
        pageHeader,
        expected,
        `${scenario.name}: effective public HTML header`,
      );
      const html = await page.text();
      assert.ok(html.includes('<link rel="canonical" href="https://mappindo.com/contacto"'), `${scenario.name}: canonical always uses the public domain`);
      assert.ok(html.includes('https://mappindo.com/brand/social-card.png'), `${scenario.name}: social fallback is an absolute public image`);
      const metadata = html.match(/<meta name="robots" content="([^"]+)"/);
      assert.ok(metadata, `${scenario.name}: public robots metadata present`);
      assert.equal(
        metadata[1].includes("noindex"),
        !scenario.runtimeIndex,
        `${scenario.name}: runtime page metadata`,
      );
      for (const path of ["/profile", "/saved", "/provider", "/admin", "/account", "/api/health"]) {
        const privatePage = await fetch(`${base}${path}`, { redirect: "manual", signal: AbortSignal.timeout(15000) });
        assert.equal(privatePage.headers.get("x-robots-tag"), noindex, `${scenario.name}: private ${path} stays noindex including redirects`);
        assert.ok(privatePage.status < 500, `${scenario.name}: ${path} does not fail`);
        await privatePage.arrayBuffer();
      }
    }
    results.push({
      scenario: scenario.name,
      buildFlag: flag,
      runtimeFlag: scenario.runtimeFlag,
      robotsHeader: header,
      staticHeader: asset.headers.get("x-robots-tag"),
      pageHeader,
      runtimeRobotsIndex: scenario.runtimeIndex,
    });
  } finally {
    child.kill();
    await exited;
  }
}
console.log(
  JSON.stringify(
    {
      buildFlag: flag,
      manifests: "routes + standalone routes passed",
      effectiveHeaders: results,
    },
    null,
    2,
  ),
);
