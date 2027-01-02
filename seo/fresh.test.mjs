import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";
import { freshness, signature } from "./fresh.mjs";
import { buildSite, pastStorePage } from "./generate.mjs";
import { changedOf, INDEXNOW_KEY, INDEXNOW_MAX, payload, send } from "./indexnow.mjs";
import { pastStore, usefulPast } from "./past.mjs";

const page = (body, title = "T") => `<html><head><title>${title}</title></head><body><header>x</header><main class="wrap">${body}</main><footer>Yenilənib: 2 yanvar</footer></body></html>`;

test("dates of checks, the footer and the related deals are not a change; a price is", () => {
  const a = page("<h1>A</h1><p>9 ₼</p><p>Qiymət 1 yanvarda yoxlanılıb · Kateqoriya</p><h2>Oxşar endirimlər</h2><p>B</p>");
  const b = page("<h1>A</h1><p>9 ₼</p><p>Qiymət 2 yanvarda yoxlanılıb · Kateqoriya</p><h2>Oxşar endirimlər</h2><p>C</p>").replace("2 yanvar</footer>", "3 yanvar</footer>");
  assert.equal(signature(a), signature(b));
  assert.notEqual(signature(a), signature(a.replace("9 ₼", "8 ₼")));
  assert.notEqual(signature(a), signature(a.replace("<title>T", "<title>U")));
});

test("the date moves only with the content; a page that left counts as changed once", () => {
  const one = freshness([{ path: "/a/", html: page("1"), first: "2026-12-20" }, { path: "/b/", html: page("1") }], {}, "2027-01-01");
  assert.equal(one.lastmod("/a/"), "2026-12-20");
  assert.equal(one.lastmod("/b/"), "2027-01-01");
  const two = freshness([{ path: "/a/", html: page("2"), first: "2026-12-20" }], one.memory, "2027-01-02");
  assert.equal(two.lastmod("/a/"), "2027-01-02");
  assert.deepEqual(two.changed, ["/a/", "/b/"]);
  const three = freshness([{ path: "/a/", html: page("2") }], two.memory, "2027-01-03");
  assert.equal(three.lastmod("/a/"), "2027-01-02");
  assert.deepEqual(three.changed, []);
});

test("IndexNow: the key file is on the site, store pages go before deals, never over the limit", async () => {
  const file = new URL(`../${INDEXNOW_KEY}.txt`, import.meta.url);
  assert.ok(existsSync(file));
  assert.equal(readFileSync(file, "utf8"), INDEXNOW_KEY);
  const body = payload([...Array.from({ length: INDEXNOW_MAX }, (_, i) => `/kampaniya/${i}/`), "/magaza/era/"]);
  assert.equal(body.urlList.length, INDEXNOW_MAX);
  assert.equal(body.urlList[0], "https://dropy.az/magaza/era/");
  assert.equal(await send([], () => assert.fail("nothing to send")), "nothing changed");
  await assert.rejects(send(["/"], async () => ({ ok: false, status: 403 })), /403/);
});

const deal = (i) => ({ title: `Mal ${i}`, discount_type: "percent", discount_value: 20 + i, price: 8, old_price: 10, end_date: "2026-11-30T19:59:59Z", end_date_estimated: false });
test("a store that had enough deals keeps an indexed page with them, marked as ended", () => {
  const now = new Date("2027-01-02T08:00:00Z");
  const last = pastStore({ name: "Decoliv", items: Array.from({ length: 30 }, (_, i) => deal(i)) }, new Date("2026-11-30T08:00:00Z"));
  assert.equal(last.items.length, 24);
  assert.ok(usefulPast(last, now));
  const html = pastStorePage("decoliv-seed", "Decoliv", last, now);
  assert.doesNotMatch(html, /noindex/);
  assert.match(html, /son endirimlər 30 noyabrda bitib/);
  assert.match(html, /<s>10 ₼<\/s> <b>8 ₼<\/b>/);
  assert.equal(usefulPast(pastStore({ name: "X", items: [deal(1)] }, now), now), null);
  assert.equal(usefulPast(last, new Date("2027-05-01T08:00:00Z")), null);
  assert.equal(usefulPast(undefined, now), null);
});

test("the Market page counts the catalogs' products and their discount", () => {
  const row = { id: "00000000-1", title: "Süd", stores: { slug: "era", name: "Era" }, categories: { slug: "market", name_az: "Market" }, discount_type: "percent", discount_value: 10 };
  const html = buildSite([row], new Date("2027-01-02T08:00:00Z"), {
    jurnalStores: new Map([["bravo-seed", 400]]), jurnalNames: new Map([["bravo-seed", "Bravo"]]),
    jurnalTop: [{ title: "Yağ", price: 5, old_price: 10, _store: { slug: "bravo-seed", name: "Bravo" } }],
  }).pages["/endirimler/market/"];
  assert.match(html, /<title>[^<]*401 məhsul, 50%-dək/);
});

test("IndexNow waits until the site shows this run, and never announces an older list", async () => {
  const state = (at, paths) => ({ "last-run.json": JSON.stringify({ at }), "changed.json": JSON.stringify(paths) });
  const answers = [state("old", ["/old/"]), state("old", ["/old/"]), state("new", ["/new/"])];
  const opts = { tries: 3, sleep: async () => {} };
  assert.deepEqual(await changedOf("new", async () => answers.shift(), opts), ["/new/"]);
  await assert.rejects(changedOf("new", async () => state("old", ["/old/"]), opts), /still shows the run of old/);
});
