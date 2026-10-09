// Read-only audit of a running local build backed by synthetic local QA/CI data.
// node tests/seo-http.integration.mjs http://127.0.0.1:3001 index|noindex [report.json]
import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { Client } from "pg";

const target = new URL(process.argv[2] || "http://127.0.0.1:3000");
const mode = process.argv[3];
assert.ok(["index", "noindex"].includes(mode), "Specify index or noindex to match the server runtime");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(target.hostname), "HTTP audit is local only");
assert.equal(target.protocol, "http:");
assert.ok(!target.username && !target.password && target.pathname === "/" && !target.search && !target.hash);
const database = new URL(process.env.DATABASE_URL || "");
assert.ok(["localhost", "127.0.0.1", "[::1]"].includes(database.hostname), "Database audit is local only");
assert.match(database.pathname, /^\/(mappindo_poststaging_qa_[a-z0-9_]+|mappindo_e1b_test_[a-z0-9_]+|mappindo_test)$/);

const origin = "https://mappindo.com";
const indexing = mode === "index";
const findings = [];
const seen = new Map();
const decode = (s) => s.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#x27;", "'");
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map(m => [m[1].toLowerCase(), decode(m[2])]));
function extract(html) {
  const tags = [...html.matchAll(/<(?:meta|link)\s[^>]*>/g)].map(m => attrs(m[0]));
  const structured = [...html.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)]
    .filter(m => attrs(m[1]).type === "application/ld+json")
    .map(m => {
      assert.ok(attrs(m[1]).nonce, "JSON-LD retains CSP nonce");
      assert.ok(!m[2].includes("<"), "JSON-LD escapes HTML delimiters");
      return JSON.parse(m[2]);
    });
  return {
    title: html.match(/<title>(.*?)<\/title>/s)?.[1],
    description: tags.find(t => t.name === "description")?.content,
    canonical: tags.find(t => t.rel === "canonical")?.href,
    robots: tags.filter(t => t.name === "robots").map(t => t.content),
    socialUrl: tags.find(t => t.property === "og:url")?.content,
    h1: (html.match(/<h1\b/g) || []).length,
    structured: structured.flatMap(item => item["@graph"] || item),
  };
}
async function get(path, { fresh = false } = {}) {
  if (!fresh && seen.has(path)) return seen.get(path);
  const start = performance.now();
  const response = await fetch(new URL(path, target), {
    redirect: "manual", signal: AbortSignal.timeout(45000), headers: { "User-Agent": "Googlebot" },
  });
  const headersMs = performance.now() - start;
  const html = await response.text();
  const result = { path, status: response.status, headerMs: Math.round(headersMs), totalMs: Math.round(performance.now() - start),
    bytes: Buffer.byteLength(html), robotsHeader: response.headers.get("x-robots-tag"), location: response.headers.get("location"),
    cache: response.headers.get("cache-control"), csp: response.headers.get("content-security-policy"), html, ...extract(html) };
  if (!fresh) seen.set(path, result);
  return result;
}
function record(result) {
  const compact = { ...result, jsonLdTypes: result.structured.map(item => item["@type"]) };
  delete compact.html;
  delete compact.csp;
  delete compact.structured;
  findings.push(compact);
}
async function publicPage(path, type) {
  const result = await get(path);
  assert.equal(result.status, 200, path);
  assert.equal(new URL(result.canonical).href, `${origin}${path}`, `${path}: canonical`);
  assert.equal(new URL(result.socialUrl).href, new URL(result.canonical).href, `${path}: Open Graph URL`);
  assert.ok(result.title && result.description, `${path}: unique readable metadata present`);
  assert.equal(result.h1, 1, `${path}: exactly one H1`);
  assert.ok(result.robots.length, `${path}: runtime robots metadata`);
  assert.equal(result.robots.some(v => v.includes("noindex")), !indexing, `${path}: indexability`);
  assert.equal((result.robotsHeader || "").includes("noindex"), !indexing, `${path}: effective robots header`);
  assert.ok(result.csp?.includes("script-src"), `${path}: CSP retained`);
  if (type) assert.ok(result.structured.some(item => item["@type"] === type), `${path}: ${type}`);
  record(result);
  return result;
}
const client = new Client({ connectionString: database.toString() });
try {
  await client.connect();
  await client.query("BEGIN READ ONLY");
  const plans = (await client.query(`SELECT t.id,t.slug,t."citySlug",t.status,t."moderationBlockedAt",u."suspendedAt",p.id AS "providerId"
    FROM "Tour" t JOIN "ProviderProfile" p ON p.id=t."providerId" JOIN "User" u ON u.id=p."userId" ORDER BY t.id`)).rows;
  const providers = (await client.query(`SELECT p.id,u."suspendedAt",EXISTS(SELECT 1 FROM "Tour" t WHERE t."providerId"=p.id AND t.status='PUBLISHED' AND t."moderationBlockedAt" IS NULL) AS eligible
    FROM "ProviderProfile" p JOIN "User" u ON u.id=p."userId" ORDER BY p.id`)).rows;
  const legal = (await client.query(`SELECT DISTINCT "documentKey" FROM "LegalDocumentVersion" WHERE status='PUBLISHED'`)).rows;
  const enabledCities = new Set((await client.query('SELECT slug FROM "OperatingCity" WHERE active=true')).rows.map(city => city.slug));
  await client.query("ROLLBACK");
  const eligible = plans.filter(p => p.status === "PUBLISHED" && !p.moderationBlockedAt && !p.suspendedAt);
  const hidden = plans.filter(p => !eligible.includes(p));
  assert.ok(eligible.length, "At least one published synthetic local plan is required");
  const pathFor = p => `/experiences/${encodeURIComponent(p.citySlug)}/${encodeURIComponent(p.slug)}`;
  const hostPath = p => `/hosts/${encodeURIComponent(p.id)}`;
  await publicPage("/", "Organization");
  await publicPage("/hosts");
  await publicPage("/contacto");
  for (const slug of [...new Set(eligible.map(p => p.citySlug))].filter(slug => enabledCities.has(slug)).slice(0, 6)) await publicPage(`/experiences/${encodeURIComponent(slug)}`);
  for (const plan of eligible.slice(0, 12)) {
    const page = await publicPage(pathFor(plan), "TouristTrip");
    assert.ok(page.html.includes(`href="/hosts/${encodeURIComponent(plan.providerId)}"`), "Visible provider link");
    assert.equal(page.html.includes(`href="/experiences/${encodeURIComponent(plan.citySlug)}"`), enabledCities.has(plan.citySlug), "Only link an eligible city");
    const trip = page.structured.find(t => t["@type"] === "TouristTrip");
    assert.equal(trip.provider.url, `${origin}/hosts/${encodeURIComponent(plan.providerId)}`);
    assert.ok(!JSON.stringify(trip).match(/"(?:internalNote|reviewedById|email|password|documentKey|userId)"/), "No private fields in trip JSON-LD");
  }
  for (const provider of providers.filter(p => p.eligible && !p.suspendedAt).slice(0, 12)) await publicPage(hostPath(provider), "ProfilePage");
  const legalPaths = { USER_TERMS: "/legal/terminos", PRIVACY_POLICY: "/legal/privacidad", PROVIDER_TERMS: "/legal/proveedores", RISK_ACKNOWLEDGEMENT: "/legal/riesgos" };
  for (const row of legal) if (legalPaths[row.documentKey]) await publicPage(legalPaths[row.documentKey]);
  const unavailable = ["/experiences/seo-missing-city", "/experiences/bogota/seo-missing-plan", "/hosts/seo-missing-provider", "/legal/seo-missing-document",
    ...hidden.slice(0, 12).map(pathFor), ...providers.filter(p => !p.eligible || p.suspendedAt).slice(0, 12).map(hostPath)];
  for (const path of new Set(unavailable)) {
    const page = await get(path);
    assert.equal(page.status, 404, `${path}: unavailable entity must return HTTP 404`);
    assert.ok(page.robots.some(v => v.includes("noindex")), `${path}: unavailable entity noindex`);
    assert.equal(page.structured.length, 0, `${path}: no private structured data`);
    record(page);
  }
  for (const path of ["/login", "/register", "/forgot-password", "/reset-password", "/saved", "/profile", "/provider", "/bookings", "/account", "/admin", "/api/health"]) {
    const page = await get(path);
    assert.ok(page.status < 500, `${path}: no server failure`);
    assert.match(page.robotsHeader || "", /noindex/, `${path}: private route header includes redirects`);
    record(page);
  }
  const alias = await get("/experiences");
  assert.equal(alias.status, 308, "Catalogue alias permanent redirect");
  assert.equal(new URL(alias.location, target).pathname, "/");
  record(alias);
  const filter = await get("/?category=culture");
  assert.equal(filter.status, 200);
  assert.ok(filter.robots.some(v => v.includes("noindex")), "Arbitrary filter remains noindex");
  assert.equal(new URL(filter.canonical).href, `${origin}/?category=culture`);
  record(filter);
  const robots = await get("/robots.txt");
  assert.equal(robots.status, 200);
  assert.equal(/^Disallow: \/\s*$/m.test(robots.html), !indexing);
  const sitemap = await get("/sitemap.xml");
  assert.equal(sitemap.status, 200);
  const urls = [...sitemap.html.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => decode(m[1]));
  assert.ok(urls.every(url => new URL(url).origin === origin), "Sitemap only public canonical origin");
  assert.equal(new Set(urls).size, urls.length, "Sitemap has no duplicates");
  if (indexing) {
    for (const p of eligible) assert.ok(urls.includes(`${origin}${pathFor(p)}`), `Published plan included: ${p.id}`);
    for (const p of hidden) assert.ok(!urls.includes(`${origin}${pathFor(p)}`), `Private plan excluded: ${p.id}`);
    for (const p of providers) assert.equal(urls.includes(`${origin}${hostPath(p)}`), p.eligible && !p.suspendedAt, `Provider eligibility: ${p.id}`);
    for (const path of ["/experiences", "/saved", "/profile", "/provider", "/bookings", "/account", "/admin"]) assert.ok(!urls.includes(`${origin}${path}`), `Private/duplicate path excluded: ${path}`);
  } else assert.equal(urls.length, 0, "Nonpublic runtime emits an empty sitemap");
  const timing = [];
  for (const path of ["/", pathFor(eligible[0])]) {
    const samples = [];
    for (let i = 0; i < 3; i++) { const result = await get(path, { fresh: true }); samples.push({ headerMs: result.headerMs, totalMs: result.totalMs, bytes: result.bytes }); }
    timing.push({ path, samples });
  }
  const report = { generatedAt: new Date().toISOString(), target: target.origin, mode, environment: "Local loopback lab; not field Core Web Vitals",
    database: "local, read-only transaction", pages: findings, sitemapUrls: urls.length,
    eligiblePlans: eligible.length, hiddenPlans: hidden.length, unavailableProfiles: providers.filter(p => !p.eligible || p.suspendedAt).length, timing };
  if (process.argv[4]) await writeFile(process.argv[4], JSON.stringify(report, null, 2));
  console.log(JSON.stringify({ passed: findings.length, sitemapUrls: urls.length, eligiblePlans: eligible.length, hiddenPlans: hidden.length, timing }, null, 2));
} finally { await client.end(); }
