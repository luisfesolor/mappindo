import assert from "node:assert/strict";
if (process.env.MAPPINDO_RUN_LOCAL_FLOW !== "1")
  throw Error(
    "Opt in with MAPPINDO_RUN_LOCAL_FLOW=1. Read-only checks against local demo seed.",
  );
const expected = new Map([
  ["cafe", "cafe-mercados"],
  ["café", "cafe-mercados"],
  ["coffee", "cafe-mercados"],
  ["cerveza", "birras"],
  ["birras", "birras"],
  ["fiesta", "birras"],
  ["rumba", "birras"],
  ["comida", "cafe-mercados"],
  ["restaurante", "cafe-mercados"],
  ["historia", "birras"],
  ["museo", "candelaria"],
  ["naturaleza", null],
  ["astronautas submarinos", null],
]);
for (const [query, first] of expected) {
  const r = await fetch(
    "http://localhost:3000/?q=" + encodeURIComponent(query),
  );
  assert.equal(r.status, 200);
  const html = await r.text();
  const cards = [
    ...html.matchAll(/<article class="tour-card">[\s\S]*?href="([^"]+)"/g),
  ].map((m) => m[1]);
  if (first)
    assert.equal(cards[0], "/experiences/bogota/dev-seed-plan-" + first, query);
  else assert.equal(cards.length, 0, "No irrelevant fallback: " + query);
  console.log(
    "PASS",
    query,
    cards.map((c) => c.split("/").at(-1)).join(", ") || "empty",
  );
}
const city = await (
  await fetch("http://localhost:3000/?q=cafe&destination=Bogota")
).text();
assert.match(city, /<article class="tour-card">/);
const otherCity = await (
  await fetch("http://localhost:3000/?q=cafe&destination=Cali")
).text();
assert.doesNotMatch(otherCity, /<article class="tour-card">/);
const otherCategory = await (
  await fetch("http://localhost:3000/?q=cafe&category=nature")
).text();
assert.doesNotMatch(otherCategory, /<article class="tour-card">/);
const fallback = await (await fetch("http://localhost:3000/?q=arte")).text();
assert.ok(
  fallback.includes("También encontramos planes que pueden gustarte"),
  "Related culture plans for art query",
);
console.log(
  "PASS accent-insensitive destination, hard city/category filters and related-only copy",
);
