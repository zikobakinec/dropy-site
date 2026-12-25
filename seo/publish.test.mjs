import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { feedLooksCut } from "./generate.mjs";
import { loadState, saveState, seal, STATE_FILES, unseal } from "./state.mjs";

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
// it no longer has to be written into git eight times a day. Since 2026-12-23
// it is one locked file: 19,689 deal titles and the markets' whole price lists
// lay open at dropy.az/seo/ for anybody to take.
const SECRET = "test-secret";
const folder = () => mkdtempSync(join(tmpdir(), "seo-"));
const memory = (from) => Object.fromEntries(STATE_FILES.map((f) => [f, JSON.stringify({ from })]));
const read = (dir, f) => JSON.parse(readFileSync(join(dir, f), "utf8"));
const answer = (body, status = 200) => async () => new Response(body, { status });
const load = (dir, fetchImpl, secret = SECRET) => loadState(dir, { secret, fetchImpl, pauseMs: 0 });

test("the memory is written as one file nobody can read without the key", async () => {
  const dir = folder();
  for (const [f, text] of Object.entries(memory("this run"))) writeFileSync(join(dir, f), text);
  saveState(dir, SECRET);
  const locked = readFileSync(join(dir, "state.bin"));
  for (const word of ["this run", "campaigns.json", "from"]) assert.equal(locked.includes(word), false, word);
  assert.throws(() => unseal(locked, "another key"));
  assert.deepEqual(unseal(locked, SECRET), memory("this run"));
  // The same memory never looks the same twice.
  assert.equal(seal(memory("x"), SECRET).equals(seal(memory("x"), SECRET)), false);
});

test("the newest memory comes from the live site", async () => {
  const dir = folder();
  writeFileSync(join(dir, "state.bin"), seal(memory("git"), SECRET));
  const asked = [];
  await load(dir, async (url) => { asked.push(url.split("?")[0]); return new Response(seal(memory("live"), SECRET)); });
  assert.deepEqual(asked, ["https://dropy.az/seo/state.bin"]);
  for (const f of STATE_FILES) assert.equal(read(dir, f).from, "live");
});

test("a site without the file gets the weekly copy in git, and without that nothing runs", async () => {
  const dir = folder();
  await assert.rejects(load(dir, answer("no", 404)), /state\.bin/);
  writeFileSync(join(dir, "state.bin"), seal(memory("git"), SECRET));
  await load(dir, answer("no", 404));
  assert.equal(read(dir, "campaigns.json").from, "git");
});

test("the last catalogs are remembered between runs", () => {
  assert.ok(STATE_FILES.includes("jurnal-last.json"));
});

test("no answer, a broken file, a wrong or missing key stops the run and touches nothing", async () => {
  const good = seal(memory("live"), SECRET);
  const cut = good.subarray(0, good.length - 5);
  const cases = [
    [async () => { throw new Error("offline"); }, SECRET],
    [answer("", 503), SECRET],
    [answer(cut), SECRET],
    [answer("<html>"), SECRET],
    [answer(good), "another key"],
    [answer(good), ""],
    [answer(good), undefined],
  ];
  for (const [fetchImpl, secret] of cases) {
    const dir = folder();
    writeFileSync(join(dir, "state.bin"), seal(memory("git"), SECRET));
    await assert.rejects(loadState(dir, { secret, fetchImpl, pauseMs: 0 }));
    for (const f of STATE_FILES) assert.equal(existsSync(join(dir, f)), false);
  }
});

test("a run that lost a part of the memory does not save the rest over it", () => {
  const dir = folder();
  for (const [f, text] of Object.entries(memory("x")).slice(1)) writeFileSync(join(dir, f), text);
  assert.throws(() => saveState(dir, SECRET), /campaigns\.json/);
  assert.equal(existsSync(join(dir, "state.bin")), false);
});

// The whole site is one download for whoever finds a ready copy of it.
test("no list of ours is published in a readable form, and no archive of the site stays behind", () => {
  const yml = readFileSync(new URL("../.github/workflows/seo.yml", import.meta.url), "utf8");
  assert.match(yml, /--exclude='\.\/seo\/\*\.json'/);
  assert.match(yml, /node seo\/state\.mjs load[\s\S]*node seo\/generate\.mjs[\s\S]*node seo\/state\.mjs save[\s\S]*Collect the site/);
  assert.match(yml, /deploy-pages@v4[\s\S]*artifacts\?name=github-pages[\s\S]*-X DELETE/);
  const ignored = readFileSync(new URL("../.gitignore", import.meta.url), "utf8").split(/\r?\n/);
  for (const f of STATE_FILES) assert.ok(ignored.includes(`/seo/${f}`), f);
});

test("the generator shows the feed our key; a refusal or a stump of a list stops it", async () => {
  const { readFeed } = await import("./generate.mjs");
  const before = process.env.FEED_KEY;
  process.env.FEED_KEY = "our-key";
  try {
    const deals = Array.from({ length: 60 }, (_, i) => ({ id: String(i) }));
    let sent;
    assert.equal((await readFeed(async (url, init) => { sent = [url, new Headers(init.headers).get("x-dropy-key")]; return Response.json(deals); })).length, 60);
    assert.match(sent[0], /^https:\/\/api\.dropy\.az\/feed\?select=/);
    assert.equal(sent[1], "our-key");
    await assert.rejects(readFeed(answer("no", 403)), /403/);
    await assert.rejects(readFeed(answer("[]")), /refusing/);
    await assert.rejects(readFeed(answer('{"ok":true}')), /refusing/);
  } finally {
    if (before === undefined) delete process.env.FEED_KEY; else process.env.FEED_KEY = before;
  }
});

// /404.html sends an old address to the deal's page of today. It used to load
// one file with all 19,000 addresses for that.
test("the not-found page loads only the few addresses that begin like the one asked for", async () => {
  const { idFiles } = await import("./generate.mjs");
  const files = idFiles({ "3fa1b2c3": "/kampaniya/a-3fa1b2c3/", "3f000000": "/kampaniya/b-3f000000/", "00aa11bb": "/kampaniya/c-00aa11bb/" });
  assert.deepEqual(files, {
    "3f": { "3fa1b2c3": "/kampaniya/a-3fa1b2c3/", "3f000000": "/kampaniya/b-3f000000/" },
    "00": { "00aa11bb": "/kampaniya/c-00aa11bb/" },
  });
  const html = readFileSync(new URL("../404.html", import.meta.url), "utf8");
  const vm = await import("node:vm");
  const script = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((x) => x.includes("/kampaniya/ids"));
  const went = [];
  const asked = [];
  const context = {
    location: { pathname: "/kampaniya/kohne-ad-3fa1b2c3/", replace: (to) => went.push(to) },
    dropyGo: () => {},
    fetch: async (url) => { asked.push(url); return { ok: true, json: async () => files["3f"] }; },
  };
  vm.runInNewContext(script, context);
  await new Promise((done) => setTimeout(done, 5));
  assert.deepEqual(asked, ["/kampaniya/ids/3f.json"]);
  assert.deepEqual(went, ["/kampaniya/a-3fa1b2c3/"]);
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
  const context = { document, location: { pathname: path }, navigator: { userAgent: ua }, fetch: async (url, init) => {
    // Nothing that makes the browser ask first (OPTIONS): half the requests.
    assert.deepEqual([url.replace(/[a-z_]+$/, ""), init.headers], ["https://api.dropy.az/rest/v1/rpc/", undefined]);
    sent.push([url.split("/").at(-1), JSON.parse(init.body)]);
  } };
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

// Owner, 2026-12-25: how many come to the app from the site. /yukle/ is also
// the link of the ads and the posts, so only a visitor from dropy.az counts here.
const openYukle = async ({ ua, referrer = "https://dropy.az/endirimler/", search = "" }) => {
  const vm = await import("node:vm");
  const html = readFileSync(new URL("../yukle/index.html", import.meta.url), "utf8");
  const sent = [];
  const went = [];
  const buttons = { play: { on: {} }, appstore: { on: {} } };
  for (const b of Object.values(buttons)) b.addEventListener = (type, fn) => void (b.on[type] = fn);
  const location = { search, replace: (to) => went.push(to), set href(to) { went.push(to); } };
  const document = { referrer, hidden: true, getElementById: (id) => buttons[id] };
  const context = { document, location, navigator: { userAgent: ua, maxTouchPoints: 0 }, setTimeout: () => {}, fetch: async (url, init) => {
    assert.deepEqual([url, init.headers, init.keepalive], ["https://api.dropy.az/rest/v1/rpc/log_usage", undefined, true]);
    sent.push(["log_usage", JSON.parse(init.body)]);
  } };
  context.window = context;
  vm.createContext(context);
  for (const [, script] of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script, context);
  return { sent, went, buttons };
};
const ANDROID = "Mozilla/5.0 (Linux; Android 14; SM-A546E) Chrome/143 Mobile";
const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) Safari";
const FROM_SITE = "&referrer=utm_source%3Ddropy.az%26utm_medium%3Dweb";

test("/yukle/ counts a visitor from the site and tells Google Play where they come from", async () => {
  const android = await openYukle({ ua: ANDROID });
  assert.deepEqual(android.sent, [web("download_android")]);
  assert.deepEqual(android.went, [`market://details?id=az.endirim.aqreqatoru${FROM_SITE}`]);
  const ios = await openYukle({ ua: IPHONE });
  assert.deepEqual(ios.sent, [web("download_ios")]);
  assert.deepEqual(ios.went, ["https://apps.apple.com/az/app/id6819821532"]);
});

test("/yukle/ on a computer counts the button that is pressed, not the page", async () => {
  const { sent, went, buttons } = await openYukle({ ua: "Mozilla/5.0 (Windows NT 10.0) Chrome/143" });
  assert.deepEqual([sent, went], [[], []]);
  assert.equal(buttons.play.href, `https://play.google.com/store/apps/details?id=az.endirim.aqreqatoru${FROM_SITE}`);
  buttons.play.on.click();
  buttons.appstore.on.click();
  assert.deepEqual(sent, [web("download_android"), web("download_ios")]);
});

test("/yukle/ leaves ads, posts and robots as they were", async () => {
  const ad = await openYukle({ ua: `${ANDROID} Instagram 400`, referrer: "https://l.instagram.com/", search: "?utm_source=ig&utm_campaign=x" });
  assert.deepEqual([ad.sent, ad.went], [[], ["market://details?id=az.endirim.aqreqatoru&referrer=utm_source%3Dig%26utm_campaign%3Dx"]]);
  const plain = await openYukle({ ua: ANDROID, referrer: "" });
  assert.deepEqual([plain.sent, plain.went], [[], ["market://details?id=az.endirim.aqreqatoru"]]);
  // A name that only begins like ours is not our site.
  assert.deepEqual((await openYukle({ ua: ANDROID, referrer: "https://dropy.az.example.com/" })).sent, []);
  assert.deepEqual((await openYukle({ ua: `${ANDROID} (compatible; Googlebot/2.1)` })).sent, []);
});

test("the site's Google Play buttons carry its name", async () => {
  const { buildSite } = await import("./generate.mjs");
  const deal = { id: "0f8fad5b-d9cb-469f-a165-70867728950e", title: "Ütü", discount_type: "percent", discount_value: "20", end_date: "2026-12-31T00:00:00Z", source_url: "https://shop.az/1", stores: { slug: "era-seed", name: "ERA" }, categories: { slug: "elektronika", name_az: "Elektronika" } };
  const { pages } = buildSite([deal], new Date("2026-12-22T08:00:00Z"));
  const read = (f) => readFileSync(new URL(f, import.meta.url), "utf8");
  const all = { ...pages, about: read("../haqqimizda/index.html"), "about source": read("../web/haqqimizda/index.html") };
  let seen = 0;
  for (const [path, html] of Object.entries(all)) {
    for (const [, href] of html.matchAll(/href="(https:\/\/play\.google\.com\/[^"]*)"/g)) {
      seen++;
      assert.equal(href, `https://play.google.com/store/apps/details?id=az.endirim.aqreqatoru${FROM_SITE.replace("&", "&amp;")}`, path);
    }
  }
  assert.ok(seen > 5, `${seen} buttons`);
});

// Owner, 2026-12-23: nobody should be able to pull our database. It answers
// only what comes through api.dropy.az, so no page may go past it.
test("no page asks the database directly", () => {
  for (const file of ["assets/count.js", "assets/go.js", "yukle/index.html", "s/index.html", "hesabat/index.html", "404.html", "seo/generate.mjs", "seo/facts.mjs", "seo/home.mjs"]) {
    const text = readFileSync(new URL(`../${file}`, import.meta.url), "utf8");
    assert.doesNotMatch(text, /supabase\.co\/rest|sb_publishable_|SUPABASE_ANON_KEY/, file);
  }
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
  assert.match(yml, /git add seo\/state\.bin seo\/landing\.json seo\/saved-on\.txt haqqimizda\/index\.html\n/);
  assert.match(yml, /node --test .*seo\/home\.test\.mjs/);
  assert.match(readFileSync(new URL("../.gitignore", import.meta.url), "utf8"), /^\/index\.html$/m);
});
