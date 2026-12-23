import { test } from "node:test";
import assert from "node:assert/strict";
import { appFonts, appStylesheet, fetchUnseen, homePage, priceText, topDeals } from "./home.mjs";
import { buildSite } from "./generate.mjs";

// SEO audit 2026-12-23, issue 1: "/" sent everyone, Google too, to the /app/
// script page: 22 words, one link, no H1. It is a ready page now, drawn with
// the app's own stylesheet.
const NOW = new Date("2026-12-23T07:15:00Z");
let n = 0;
const deal = (store, pct, over = {}) => ({
  id: `${String(++n).padStart(8, "0")}-aaaa`,
  title: `Məhsul ${n}`,
  description: `${store}: 100.00 ₼ → ${100 - pct}.00 ₼`,
  discount_type: "percent",
  discount_value: String(pct),
  discount_label: null,
  start_date: "2026-12-10T08:00:00Z",
  created_at: "2026-12-10T08:00:00Z",
  end_date: "2027-01-20T19:59:59Z",
  end_date_estimated: true,
  image_url: `https://x.test/${n}.jpg`,
  stores: { slug: `${store}-seed`, name: store.toUpperCase(), logo_url: `https://x.test/${store}.png` },
  categories: { slug: "elektronika", name_az: "Elektronika" },
  ...over,
});
const market = (slug, name, total) => ({
  store: { slug, name, logo_url: "https://x.test/m.png" },
  total,
  subcats: [],
  catalogs: [{ id: "L", title: "Kataloq 17-31 Dekabr", description: "", source_url: null, end_date: "2026-12-31T19:59:59.999+00:00", estimated: false }],
  items: [{ title: "Süd", image_url: "https://x.test/sud.jpg", catalog_campaign_id: "L" }],
});
const APP = '<link rel="modulepreload" crossorigin href="/app/assets/react-1.js"><link rel="stylesheet" crossorigin href="/app/assets/index-DKSn6pep.css">';
const build = (deals, over = {}) => {
  const stores = [...new Map(deals.map((d) => [d.stores.slug, d.stores])).values()].map((s) => ({ ...s, items: deals.filter((d) => d.stores.slug === s.slug) }));
  return homePage({ deals, categories: [{ slug: "elektronika", name: "Elektronika", items: deals }], stores, markets: [market("bravo-seed", "Bravo", 614), market("oba-seed", "OBA Market", 633)], stylesheet: appStylesheet(APP), now: NOW, ...over });
};

test("the home page is readable without scripts: one H1, stores, prices, dates and links", () => {
  const html = build([deal("era", 40), deal("jysk", 30, { end_date: "2026-12-26T19:59:59Z", end_date_estimated: false })]);
  assert.match(html, /<title>Bakıda endirimlər bu gün: 2 mağaza bir yerdə \| Dropy\.az<\/title>/);
  assert.equal((html.match(/<h1/g) || []).length, 1);
  assert.match(html, /<h1[^>]*>Azərbaycanda bu günün endirimləri<\/h1>/);
  assert.match(html, /<link rel="canonical" href="https:\/\/dropy\.az\/" \/>/);
  assert.ok(!html.includes("noindex"));
  assert.match(html, /<b class="num">60 ₼<\/b><s class="num">100 ₼<\/s>/);
  assert.match(html, /Son gün: 26 dekabr/);
  assert.match(html, /<a href="\/kampaniya\/mehsul-1-00000001\/">Məhsul 1<\/a>/);
  assert.match(html, /href="\/endirimler\/elektronika\/"/);
  assert.match(html, /href="\/magaza\/jysk\/"/);
  assert.match(html, /href="\/endirim-jurnali\/bravo\/">Bravo endirim jurnalı<\/a>/);
  assert.match(html, /17–31 dekabr 2026/);
  assert.match(html, /<b class="num">1 249<\/b> aktiv endirim/, "deals plus catalog products");
});

test("it looks like the app: the app's own stylesheet, whatever its file is called", () => {
  assert.equal(appStylesheet(APP), "/app/assets/index-DKSn6pep.css");
  assert.throws(() => appStylesheet("<html></html>"), /stylesheet/);
  assert.match(build([deal("era", 40)]), /<link rel="stylesheet" href="\/app\/assets\/index-DKSn6pep\.css" \/>/);
});

// Without this the title is first drawn in another typeface, takes three lines, then jumps back to two.
test("the four typeface files the first screen needs are asked for at once", () => {
  const css = ["fraunces-latin-ext", "fraunces-latin", "fraunces-vietnamese", "manrope-cyrillic", "manrope-latin-ext", "manrope-latin"].map((f) => `@font-face{src:url(/app/assets/${f}-wght-normal-Ab1_-x.woff2)format("woff2-variations")}`).join("");
  const fonts = appFonts(css);
  assert.deepEqual(fonts, ["fraunces-latin-ext", "fraunces-latin", "manrope-latin-ext", "manrope-latin"].map((f) => `/app/assets/${f}-wght-normal-Ab1_-x.woff2`));
  assert.equal((build([deal("era", 40)], { fonts }).match(/<link rel="preload" href="[^"]+\.woff2" as="font" type="font\/woff2" crossorigin \/>/g) || []).length, 4);
});

test("the search engines' ownership codes stay on the home page", () => {
  const html = build([deal("era", 40)]);
  assert.match(html, /name="google-site-verification" content="wCw_REq40FkF7cN2wkxMXclufNYFbNUp9BrQB-nxxAI"/);
  assert.match(html, /name="msvalidate\.01" content="66354C6981813485B44002104AC64846"/);
});

// The store list keeps a logo only inside the store's deals: the row was drawn without logos.
test("the store row shows each store's logo, or coloured initials", () => {
  const bare = deal("omid", 20);
  bare.stores = { ...bare.stores, logo_url: null };
  const { stores, categories, campaigns } = buildSite([deal("era", 40), bare], NOW);
  const row = build(campaigns, { stores, categories }).match(/<ul class="store-band">.*?<\/ul>/)[0];
  assert.match(row, /<img src="https:\/\/wsrv\.nl\/[^"]*era\.png[^"]*"[^>]*\/><\/span><span>ERA /);
  assert.match(row, /class="logo initials tone-[012]"[^>]*>O<\/span><span>OMID /);
});

// Issue 21: the first deal of the site was a cable the store no longer sells.
test("a deal the store's last check did not find is never on top", () => {
  const gone = deal("ispace", 89);
  const picked = topDeals([gone, deal("era", 40), deal("jysk", 30)], { unseen: new Set([gone.id]), now: NOW });
  assert.deepEqual(picked.map((d) => d.stores.name), ["ERA", "JYSK"]);
});

test("top deals have a price and a photo, are at least two days old, and stores take turns", () => {
  const list = [
    deal("era", 50),
    deal("era", 45),
    deal("jysk", 30),
    deal("a", 80, { description: "Endirim" }),
    deal("b", 80, { image_url: null }),
    deal("c", 80, { created_at: "2026-12-22T08:00:00Z" }),
    deal("d", 80, { end_date: "2026-12-22T19:59:59Z" }),
  ];
  assert.deepEqual(topDeals(list, { unseen: new Set(), now: NOW }).map((d) => `${d.stores.name} ${d.discount_value}`), ["ERA 50", "JYSK 30", "ERA 45"]);
});

test("prices read like the app's", () => {
  assert.equal(priceText(49), "49 ₼");
  assert.equal(priceText(19.99), "19,99 ₼");
  assert.equal(priceText(2300), "2 300 ₼");
  assert.equal(priceText(3999.9), "3 999,90 ₼");
});

test("structured data names the company once, with its real accounts, and lists only the deals shown", () => {
  const html = build([deal("era", 40)]);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1]));
  const org = ld.filter((x) => x["@type"] === "Organization");
  assert.equal(org.length, 1);
  assert.deepEqual(org[0].sameAs, ["https://www.instagram.com/dropy.az/", "https://www.tiktok.com/@dropy.az", "https://www.youtube.com/@dropyaz"]);
  assert.equal(org[0].contactPoint.email, "support@dropy.az");
  const list = ld.find((x) => x["@type"] === "ItemList");
  assert.equal(list.itemListElement.length, 1);
  assert.match(list.itemListElement[0].url, /^https:\/\/dropy\.az\/kampaniya\//);
});

// What the old redirect also did must keep working.
const visit = async (html, { search = "", hash = "", stored = null, language = "az-AZ" } = {}) => {
  const vm = await import("node:vm");
  let to = null;
  const location = { search, hash, replace: (u) => void (to = u) };
  const code = html.match(/<script>\/\* where to \*\/([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(code, { location, navigator: { language, languages: [language] }, localStorage: { getItem: () => stored }, encodeURIComponent });
  return to;
};
test("visitors stay on the home page; the saved language, sign-in returns and old about links still work", async () => {
  const html = build([deal("era", 40)]);
  assert.equal(await visit(html), null);
  assert.equal(await visit(html, { search: "?utm_source=ig" }), null);
  assert.equal(await visit(html, { language: "en-US" }), null, "Googlebot reads this page");
  assert.equal(await visit(html, { stored: "az", language: "ru-RU" }), null);
  assert.equal(await visit(html, { language: "ru-RU" }), null, "offered, never forced: a robot with a Russian browser must read this page too");
  assert.equal(await visit(html, { stored: "en" }), "/app/?p=%2Fen");
  assert.equal(await visit(html, { search: "?haqqimizda" }), "/haqqimizda/");
  assert.equal(await visit(html, { hash: "#access_token=x" }), "/app/#access_token=x");
  assert.equal(await visit(html, { search: "?code=abc" }), "/app/?code=abc");
});

test("a Russian browser on its first visit gets an offer to read the site in Russian", async () => {
  const vm = await import("node:vm");
  const html = build([deal("era", 40)]);
  assert.match(html, /<p class="ru-bar" lang="ru" hidden><a href="\/app\/\?p=%2Fru" data-lang="ru">/);
  const shown = (stored, language) => {
    const bar = { hidden: true };
    const code = html.match(/<script>\/\* offer Russian \*\/([\s\S]*?)<\/script>/)[1];
    vm.runInNewContext(code, { document: { querySelector: () => bar }, navigator: { language, languages: [language] }, localStorage: { getItem: () => stored } });
    return !bar.hidden;
  };
  assert.equal(shown(null, "ru-RU"), true);
  assert.equal(shown("az", "ru-RU"), false);
  assert.equal(shown(null, "az-AZ"), false);
});

// The list comes from the public API: what a store's own last check did not find.
test("unseen deals are read page by page; a day without checks looks further back", async () => {
  const asked = [];
  const answer = (total) => async (url) => {
    asked.push(new URL(url));
    const from = Number(new URL(url).searchParams.get("offset"));
    return { ok: true, json: async () => Array.from({ length: Math.max(0, Math.min(1000, total - from)) }, (_, i) => ({ id: `x${from + i}` })) };
  };
  const env = { SUPABASE_URL: "https://db.test", SUPABASE_ANON_KEY: "k" };
  const ids = await fetchUnseen({ live: 13000, now: NOW, env, get: answer(1300) });
  assert.equal(ids.size, 1300);
  assert.equal(asked.length, 2);
  assert.match(asked[0].searchParams.get("or"), /^\(last_verified_at\.lt\.2026-12-22T05:15:00\.000Z,last_verified_at\.is\.null\)$/);

  asked.length = 0;
  await fetchUnseen({ live: 2000, now: NOW, env, get: answer(1900) });
  assert.match(asked.at(-1).searchParams.get("or"), /2026-12-21T05:15:00/, "most deals unseen: the check itself did not run");

  await assert.rejects(fetchUnseen({ live: 10, now: NOW, env, get: async () => ({ ok: false, status: 500 }) }), /500/);
  assert.equal(await fetchUnseen({ live: 10, now: NOW, env: {} }), null);
});

test("an empty section is left out, and text from stores is escaped", () => {
  const html = build([deal("era", 40, { title: 'TV <b>"55"</b>' })], { markets: [] });
  assert.ok(!html.includes("Market kataloqları</h2>"));
  assert.ok(!html.includes("Bitməsinə az qalıb"));
  assert.match(html, /TV &lt;b&gt;&quot;55&quot;&lt;\/b&gt;/);
});
