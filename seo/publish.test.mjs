import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { feedLooksCut } from "./generate.mjs";
import { loadState, STATE_FILES } from "./state.mjs";

const HOUR = 3600_000;
const at = "2026-12-22T08:00:00.000Z";
const now = (h) => Date.parse(at) + h * HOUR;

// Audit A6-07: a feed cut in half would have turned thousands of pages into "ended".
test("a feed much smaller than the last one is not published", () => {
  assert.equal(feedLooksCut(1000, { rows: 7400, at }, now(4)), true);
  assert.equal(feedLooksCut(5300, { rows: 7400, at }, now(4)), false);
  assert.equal(feedLooksCut(1000, null, now(4)), false);
});

test("a drop that stays for two days is real", () => {
  assert.equal(feedLooksCut(1000, { rows: 7400, at }, now(49)), false);
});

// Audit A6-06: what the generator remembers is read from the site itself, so
// it no longer has to be written into git eight times a day.
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), "seo-"));
  for (const f of STATE_FILES) writeFileSync(join(dir, f), '{"from":"git"}');
  return dir;
};
const read = (dir, f) => JSON.parse(readFileSync(join(dir, f), "utf8"));

test("the newest memory comes from the live site", async () => {
  const dir = folder();
  await loadState(dir, async (url) => new Response(JSON.stringify({ from: url.split("/").at(-1).split("?")[0] })), 0);
  for (const f of STATE_FILES) assert.equal(read(dir, f).from, f);
});

test("a file the site does not have yet stays as in git", async () => {
  const dir = folder();
  await loadState(dir, async () => new Response("no", { status: 404 }), 0);
  assert.equal(read(dir, "campaigns.json").from, "git");
});

test("the last catalogs are remembered between runs", () => {
  assert.ok(STATE_FILES.includes("jurnal-last.json"));
});

test("no answer or a broken file stops the run, nothing is half replaced", async () => {
  for (const answer of [async () => { throw new Error("offline"); }, async () => new Response("", { status: 503 }), async (u) => new Response(u.includes("stores.json") ? '{"cut":' : '{"ok":1}')]) {
    const dir = folder();
    await assert.rejects(loadState(dir, answer, 0));
    for (const f of STATE_FILES) assert.equal(read(dir, f).from, "git");
  }
});

// Audit A6-08: the same anonymous counters as in the app, on the plain pages.
const countPage = async ({ path = "/kampaniya/x-1/", ua = "Mozilla/5.0", deal = "0f8fad5b-d9cb-469f-a165-70867728950e" } = {}) => {
  const vm = await import("node:vm");
  const sent = [];
  let onClick;
  const document = {
    body: { getAttribute: (n) => (n === "data-deal" ? deal : null) },
    addEventListener: (type, fn) => void (type === "click" && (onClick = fn)),
  };
  const context = { document, location: { pathname: path }, navigator: { userAgent: ua }, fetch: async (url, init) => void sent.push([url.split("/").at(-1), JSON.parse(init.body)]) };
  vm.runInNewContext(readFileSync(new URL("../assets/count.js", import.meta.url), "utf8"), context);
  const click = (href, attrs = {}) => onClick({ target: { closest: () => ({ href, getAttribute: (n) => attrs[n] ?? null }) } });
  return { sent, click };
};
const web = (key) => ["log_usage", { p_platform: "web", p_events: [{ type: "web", key }] }];

test("a plain page counts itself, the way to the store and the downloads", async () => {
  const deal = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const { sent, click } = await countPage();
  assert.deepEqual(sent, [["track_events", { p_events: [{ type: "open", campaign_id: deal }] }], web("page_deal")]);
  sent.length = 0;
  click("https://shop.az/1", { rel: "nofollow noopener" });
  click("https://apps.apple.com/az/app/id6819821532");
  click("https://play.google.com/store/apps/details?id=az.endirim.aqreqatoru");
  click("https://dropy.az/magazalar/");
  assert.deepEqual(sent, [["track_events", { p_events: [{ type: "outbound", campaign_id: deal }] }], web("to_store"), web("download_ios"), web("download_android")]);
  assert.deepEqual((await countPage({ path: "/magaza/era/", deal: null })).sent, [web("page_store")]);
  assert.deepEqual((await countPage({ path: "/endirimler/", deal: null })).sent, [web("page_list")]);
});

test("robots are not counted", async () => {
  assert.deepEqual((await countPage({ ua: "Mozilla/5.0 (compatible; Googlebot/2.1)" })).sent, []);
});

test("every generated page has the counter, a deal page its number", async () => {
  const { buildSite } = await import("./generate.mjs");
  const deal = { id: "0f8fad5b-d9cb-469f-a165-70867728950e", title: "Ütü", discount_type: "percent", discount_value: "20", end_date: "2026-12-31T00:00:00Z", source_url: "https://shop.az/1", stores: { slug: "era-seed", name: "ERA" }, categories: { slug: "elektronika", name_az: "Elektronika" } };
  const { pages } = buildSite([deal], new Date("2026-12-22T08:00:00Z"));
  for (const [path, html] of Object.entries(pages)) assert.ok(html.includes('<script src="/assets/count.js" defer></script>'), path);
  assert.match(pages["/kampaniya/utu-0f8fad5b/"], /<body data-deal="0f8fad5b-d9cb-469f-a165-70867728950e">/);
  assert.match(pages["/magaza/era/"], /<body>/);
});

// The last invite draw is on 28 December 2026 at 20:00 Baku; after it a shared
// link must not promise the gift card any more.
test("the invite card stops promising the gift after the last draw", async () => {
  const { inviteCard } = await import("./generate.mjs");
  const html = readFileSync(new URL("../a/index.html", import.meta.url), "utf8");
  assert.equal(inviteCard(html, new Date("2026-12-28T15:59:00Z")), html);
  const after = inviteCard(html, new Date("2026-12-28T16:00:00Z"));
  assert.doesNotMatch(after, /hədiyyə kartı|og-gift/);
  assert.match(after, /<meta property="og:description" content="Mağazaların bütün endirimləri bir tətbiqdə\." \/>/);
  assert.match(after, /content="https:\/\/dropy\.az\/assets\/og-image\.png"/);
});

// SEO audit 2026-12-23, issue 1: the 3D page about the app has its own address,
// "/" is written by the generator on every run.
test("the about page lives at /haqqimizda/ and sends nobody away", () => {
  for (const f of ["../haqqimizda/index.html", "../web/haqqimizda/index.html"]) {
    const html = readFileSync(new URL(f, import.meta.url), "utf8");
    assert.match(html, /<link rel="canonical" href="https:\/\/dropy\.az\/haqqimizda\/" \/>/, f);
    assert.match(html, /property="og:url" content="https:\/\/dropy\.az\/haqqimizda\/"/, f);
    assert.doesNotMatch(html, /location\.replace/, f);
    for (const mark of ["seo", "deals", "stores"]) if (mark !== "seo") assert.ok(html.includes(`<!-- ${mark}:start -->`), `${f}: ${mark}`);
  }
});

test("the site is not published without its home page, and the weekly copy does not ask git for it", () => {
  const yml = readFileSync(new URL("../.github/workflows/seo.yml", import.meta.url), "utf8");
  assert.match(yml, /for f in index\.html haqqimizda\/index\.html app\/index\.html/);
  assert.match(yml, /git add seo\/\*\.json seo\/saved-on\.txt haqqimizda\/index\.html\n/);
  assert.match(yml, /node --test .*seo\/home\.test\.mjs/);
  assert.match(readFileSync(new URL("../.gitignore", import.meta.url), "utf8"), /^\/index\.html$/m);
});
