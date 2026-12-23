import { test } from "node:test";
import assert from "node:assert/strict";
import { catalogPeriod, periodText, jurnalTitle, lastCatalog, sharperLogo, monogramTone, esc, jsonLd, badge, spreadByStore, urlSlug, injectLanding, buildSite, slugify, campaignPath, pricePair, endedCampaignPage, campaignPage, isThinCampaign, landingDeals, dealsBlock, storesBlock, injectBetween, applyLanding, LANDING_DEALS, DEALS_START, DEALS_END, STORES_START, STORES_END, EVENTS, eventPhase, eventInSeason, eventYear, shareStubPage, shareLinkPath, storeTitle, storeDescription, redirectPage, thumb, buildJurnal, emptyJurnalPage, jurnalPath, manat, JURNAL_HUB, JURNAL_TOP, catalogLinks, clampDescription, jurnalItemListLd, OG_IMAGE, llmsTxt, answerLine, topCatalogItems, landingBlock, urlsetXml, dealLastmod, robotsTxt } from "./generate.mjs";

const row = (id, store, pct, cat = "elektronika") => ({
  id,
  title: `Məhsul ${id}`,
  discount_type: "percent",
  discount_value: String(pct),
  end_date: "2026-10-31T19:59:59Z",
  end_date_estimated: false,
  source_url: `https://shop.az/${id}`,
  image_url: `https://shop.az/${id}.jpg`,
  stores: { slug: `${store}-seed`, name: store.toUpperCase() },
  categories: { slug: cat, name_az: "Elektronika" },
});

test("escapes HTML and never lets JSON-LD close its script tag", () => {
  assert.equal(esc(`<a href="x">&</a>`), "&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;");
  assert.ok(!jsonLd({ name: "</script><script>" }).slice(35, -9).includes("</script>"));
});

test("badge shows percent, amount, or a short label", () => {
  assert.equal(badge({ discount_type: "percent", discount_value: "49.6" }), "-50%");
  assert.equal(badge({ discount_type: "amount", discount_value: "30" }), "-30 ₼");
  assert.equal(badge({ discount_type: "gift", discount_label: "1+1" }), "1+1");
  assert.equal(badge({ discount_type: "gift", discount_label: "çox uzun bir kampaniya etiketi burada" }), "Endirim");
});

test("spreadByStore never puts one store first twice in a row while others remain", () => {
  const out = spreadByStore([row(1, "era", 40), row(2, "era", 30), row(3, "era", 20), row(4, "bravo", 10)]);
  assert.deepEqual(out.map((c) => c.id), [1, 4, 2, 3]);
});

test("store URLs drop the internal -seed suffix", () => {
  assert.equal(urlSlug("kontakt-home-seed"), "kontakt-home");
  assert.equal(urlSlug("myfilter-az-mv24szib"), "myfilter-az-mv24szib");
});

test("landing block is inserted once before the footer and replaced on later runs", () => {
  const html = "<main></main>\n      <footer>x</footer>";
  const once = injectLanding(html, "<!-- seo:start -->A<!-- seo:end -->");
  const twice = injectLanding(once, "<!-- seo:start -->B<!-- seo:end -->");
  assert.ok(once.indexOf("A") < once.indexOf("<footer"));
  assert.equal(twice.match(/seo:start/g).length, 1);
  assert.ok(twice.includes("B") && !twice.includes(">A<"));
});

test("middle way: hub, category and store pages each show their best few deals (2026-10-29)", () => {
  const { pages } = buildSite([row(1, "era", 40), row(2, "bravo", 20, "market")], new Date("2026-10-16T08:00:00Z"));
  assert.deepEqual(Object.keys(pages).sort(), [
    "/endirimler/", "/endirimler/11-11/", "/endirimler/black-friday/", "/endirimler/elektronika/", "/endirimler/market/", "/endirimler/yeni-il/",
    "/kampaniya/mehsul-1-1/", "/kampaniya/mehsul-2-2/",
    "/magaza/bravo/", "/magaza/era/", "/magazalar/",
  ]);
  assert.match(pages["/magaza/era/"], /<h1>ERA endirimləri və kataloqu<\/h1>/);
  assert.match(pages["/magaza/era/"], /<title>ERA endirimləri 40%-dək — 1 aksiya \(Oktyabr 2026\) \| Dropy\.az<\/title>/);
  // Every page's footer links the strongest pages (internal linking, 2026-11-10).
  assert.match(pages["/magaza/era/"], /class="popular"><a href="\/magaza\/bravo\/">BRAVO endirimləri<\/a>/);
  assert.match(pages["/magaza/era/"], /class="intro"/);
  // Cards lead to our own campaign page; only that page links out to the store.
  assert.match(pages["/magaza/era/"], /href="\/kampaniya\/mehsul-1-1\/"/);
  assert.match(pages["/endirimler/"], /\| Dropy\.az</);
  assert.match(pages["/kampaniya/mehsul-1-1/"], /href="https:\/\/shop\.az\/1" rel="nofollow noopener"/);
  assert.match(pages["/endirimler/"], /<link rel="canonical" href="https:\/\/dropy\.az\/endirimler\/" \/>/);
  assert.doesNotMatch(Object.values(pages).join(""), /Bak[ıi]/);
});

// SEO audit 2026-12-23, issue 9: "/" answers "endirimlər", this page "kampaniyalar" and "aksiyalar".
test("the campaigns page has its own words, not the home page's", () => {
  const hub = buildSite([row(1, "era", 40)], new Date("2026-12-16T08:00:00Z")).pages["/endirimler/"];
  assert.match(hub, /<title>Endirim kampaniyaları və aksiyalar, dekabr 2026 \| Dropy\.az<\/title>/);
  assert.match(hub, /<h1>Endirim kampaniyaları və aksiyalar<\/h1>/);
});

test("campaign slugs are readable Latin and stable per id", () => {
  assert.equal(slugify("Qadın köynəyi İPƏK — Şəhər ÇAĞ!"), "qadin-koyneyi-ipek-seher-cag");
  assert.equal(campaignPath({ id: "07f873cf-e1e6", title: "Apple Watch Ultra 2" }), "/kampaniya/apple-watch-ultra-2-07f873cf/");
  assert.equal(campaignPath({ id: "abcdef12-9", title: "!!!" }), "/kampaniya/abcdef12/");
});

test("reads every price format the stores use", () => {
  assert.deepEqual(pricePair("1.688,00 ₼ → 1.343,00 ₼"), { oldPrice: 1688, newPrice: 1343 });
  assert.deepEqual(pricePair("1229.00 ₼ → 825.00 ₼"), { oldPrice: 1229, newPrice: 825 });
  assert.deepEqual(pricePair("27,00 ₼ → 9,50 ₼"), { oldPrice: 27, newPrice: 9.5 });
  assert.equal(pricePair("50%-dək endirim"), undefined);
});

test("a campaign page carries Product data with the real sale price", () => {
  const c = { ...row(1, "era", 25), discount_label: "1000 ₼ → 750 ₼" };
  const { pages } = buildSite([c], new Date("2026-10-16T08:00:00Z"));
  const html = pages[campaignPath(c)];
  assert.match(html, /"@type":"Product"/);
  assert.match(html, /"price":"750.00","priceCurrency":"AZN"/);
  assert.match(html, /<s>1 000 ₼<\/s> <b>750 ₼<\/b>/);
});

test("an ended campaign page is noindex and points to live alternatives", () => {
  const html = endedCampaignPage(
    { path: "/kampaniya/x-1/", title: "Köhnə endirim", storeSlug: "era-seed", storeName: "ERA", catName: "Elektronika" },
    [row(2, "bravo", 30)],
    "2026-10-16T08:00:00Z",
  );
  assert.match(html, /<meta name="robots" content="noindex, follow" \/>/);
  assert.match(html, /artıq bitib/);
  assert.match(html, /href="\/kampaniya\/mehsul-2-2\/"/);
});

test("landingDeals keeps only deals with a real image, spread by store, at most LANDING_DEALS", () => {
  const rows = [row(1, "era", 50), row(2, "era", 40), row(3, "bravo", 30), { ...row(4, "oba", 20), image_url: null }];
  for (let i = 10; i < 30; i++) rows.push(row(i, `s${i}`, 10));
  const out = landingDeals(rows);
  assert.equal(out.length, LANDING_DEALS);
  assert.ok(out.every((c) => c.image_url.startsWith("https://")));
  assert.notEqual(out[0].stores.slug, out[1].stores.slug);
});

test("dealsBlock links each card to its campaign page and escapes text", () => {
  const deal = { ...row(7, "era", 30), id: "abcdef12-0000", title: `Ütü <b>"Pro"</b>` };
  const html = dealsBlock([deal]);
  assert.ok(html.includes(`href="${campaignPath(deal)}"`));
  assert.match(html, /Ütü &lt;b&gt;&quot;Pro&quot;&lt;\/b&gt;/);
  assert.match(html, /class="deal-card"/);
  assert.match(html, />-30%</);
});

test("storesBlock shows a logo or the store's initials, and links to the store page", () => {
  const html = storesBlock([
    { slug: "era-seed", name: "ERA", items: [{ stores: { logo_url: "https://era.az/l.png" } }] },
    { slug: "bravo-seed", name: "Bravo Market", items: [{ stores: { logo_url: null } }] },
  ]);
  assert.match(html, /href="\/magaza\/era\/"[\s\S]*src="https:\/\/wsrv\.nl\/\?url=https%3A%2F%2Fera\.az%2Fl\.png&amp;w=160/);
  assert.match(html, /href="\/magaza\/bravo\/"[\s\S]*>BM</);
});

test("injectBetween replaces only the content between markers, and is a no-op without them", () => {
  const html = `a ${DEALS_START}old${DEALS_END} b`;
  assert.equal(injectBetween(html, DEALS_START, DEALS_END, "new"), `a ${DEALS_START}new${DEALS_END} b`);
  assert.equal(injectBetween("plain", DEALS_START, DEALS_END, "new"), "plain");
});

test("applyLanding fills the seo, deals and stores blocks", () => {
  const html = `<main>${DEALS_START}${DEALS_END}${STORES_START}${STORES_END}</main><!-- seo:start --><!-- seo:end --><footer></footer>`;
  const out = applyLanding(html, { seo: "<!-- seo:start -->S<!-- seo:end -->", deals: "D", stores: "T" });
  assert.match(out, /deals:start -->D<!-- deals:end/);
  assert.match(out, /stores:start -->T<!-- stores:end/);
  assert.match(out, /seo:start -->S<!-- seo:end/);
});

test("a deal that left the showcase but is still live keeps its URL, says 'in the app', and is noindex", () => {
  const entry = { path: "/kampaniya/x-1/", title: "Ütü", storeSlug: "era-seed", storeName: "ERA", catName: "Elektronika" };
  const html = endedCampaignPage(entry, [], "2026-10-31T00:00:00Z", { inApp: true });
  assert.match(html, /noindex, follow/);
  assert.match(html, /Dropy\.az tətbiqində baxın/);
  assert.doesNotMatch(html, /bitib/);
  assert.match(html, /href="\/magaza\/era\/"/);
});

test("thin deal pages (no price, almost no text) are noindex; ones with a price are not", () => {
  const thin = { ...row(1, "era", 40), discount_label: "Endirim", description: "" };
  const priced = { ...row(2, "era", 40), discount_label: "100 ₼ → 80 ₼" };
  assert.equal(isThinCampaign(thin), true);
  assert.equal(isThinCampaign(priced), false);
  assert.match(campaignPage(thin, [], "2026-10-31T00:00:00Z"), /noindex, follow/);
  assert.doesNotMatch(campaignPage(priced, [], "2026-10-31T00:00:00Z"), /noindex/);
});

test("event pages always exist, fill with tagged deals and get linked from the hub in season (11.11, 2026-11-01)", () => {
  const rows = [row(1, "era", 40), row(2, "bravo", 30), { ...row(3, "kontakt", 25), event_tag: "11-11" }, { ...row(4, "era", 50), event_tag: "11-11" }];
  const nov5 = new Date("2026-11-05T10:00:00Z");
  const { pages } = buildSite(rows, nov5);
  const p = pages["/endirimler/11-11/"];
  assert.ok(p.includes("<h1>11.11 endirimləri 2026</h1>"));
  assert.ok(p.includes("Məhsul 3") && p.includes("Məhsul 4"));
  // Few tagged deals: the week's other big discounts fill the page under their own heading (2026-11-21).
  assert.ok(p.indexOf("Məhsul 4") < p.indexOf("həftəsinin digər böyük endirimləri") && p.includes("Məhsul 1<"));
  assert.ok(pages[campaignPath(rows[2])], "tagged deals get their own campaign page");
  assert.ok(pages["/endirimler/"].includes('href="/endirimler/11-11/"'));
  assert.ok(!pages["/endirimler/"].includes('href="/endirimler/black-friday/"'));
  const bf = pages["/endirimler/black-friday/"];
  assert.ok(bf.includes("mağazalar elan etdikcə") && bf.includes("Bu günün seçilmiş endirimləri"));
  assert.ok(!bf.includes("Bakı"));
});

test("event dates and phases: Black Friday 2026 is 27 November; 11.11 ends with the day in Baku", () => {
  const bf = EVENTS.find((e) => e.tag === "black-friday");
  assert.equal(bf.day(2026).toISOString().slice(0, 10), "2026-11-27");
  assert.equal(bf.day(2027).toISOString().slice(0, 10), "2027-11-26");
  const ev = EVENTS.find((e) => e.tag === "11-11");
  assert.equal(eventPhase(ev, new Date("2026-11-11T19:00:00Z")), "before");
  assert.equal(eventPhase(ev, new Date("2026-11-11T20:30:00Z")), "after");
  assert.equal(eventInSeason(ev, new Date("2026-10-30T12:00:00Z")), false);
  assert.equal(eventInSeason(ev, new Date("2026-11-01T12:00:00Z")), true);
  assert.equal(eventInSeason(ev, new Date("2026-11-13T12:00:00Z")), false);
});

test("store × category page appears only with enough deals, and the store page links to it (2026-11-10)", () => {
  const rows = [1, 2, 3, 4].map((i) => row(i, "kontakt", 10 * i)).concat([row(5, "kontakt", 15, "geyim"), row(6, "bravo", 20, "market")]);
  const { pages, storeCats } = buildSite(rows, new Date("2026-11-10T08:00:00Z"));
  assert.deepEqual(storeCats.map((sc) => sc.path), ["/magaza/kontakt/elektronika/"]);
  const p = pages["/magaza/kontakt/elektronika/"];
  assert.match(p, /<title>KONTAKT elektronika endirimləri — 4 aktiv \| Dropy\.az<\/title>/);
  assert.match(p, /<h1>KONTAKT elektronika endirimləri<\/h1>/);
  assert.ok(!pages["/magaza/kontakt/geyim/"], "1 deal is too thin for its own page");
  assert.match(pages["/magaza/kontakt/"], /href="\/magaza\/kontakt\/elektronika\/"/);
  assert.match(pages["/endirimler/elektronika/"], /<title>Elektronika endirimləri — 4 aktiv, 40%-dək/);
});

test("sitemap index lists the three sitemaps", async () => {
  const { sitemapIndexXml, urlsetXml, monthYear } = await import("./generate.mjs");
  const idx = sitemapIndexXml(["sitemap-stores.xml", "sitemap-deals.xml"], "2026-11-10");
  assert.match(idx, /<sitemapindex/);
  assert.match(idx, /<loc>https:\/\/dropy\.az\/sitemap-stores\.xml<\/loc>/);
  assert.match(urlsetXml(["/magaza/era/"], "2026-11-10"), /<loc>https:\/\/dropy\.az\/magaza\/era\/<\/loc>/);
  assert.equal(monthYear(new Date("2026-11-30T21:00:00Z")), "Dekabr 2026"); // Baku is already 1 Dec
});

test("shared deal link page previews the deal's own photo and discount", () => {
  const c = { id: "6fb58678-a39e-4e51-bb22-198823071174", title: "Kukla <Barbie>", discount_type: "percent", discount_value: 40, image_url: "https://img.example/b.jpg", stores: { slug: "supertoys-seed", name: "Supertoys", logo_url: null } };
  assert.equal(shareLinkPath(c), "/a/k/6fb58678-a39e-4e51-bb22-198823071174/");
  const html = shareStubPage(c, "/kampaniya/kukla-barbie-6fb58678/");
  assert.ok(html.includes('<meta property="og:image" content="https://wsrv.nl/?url=https%3A%2F%2Fimg.example%2Fb.jpg&amp;w=1080&amp;we&amp;output=jpg&amp;bg=white&amp;q=78&amp;default=1" />'));
  assert.ok(html.includes('<meta property="og:title" content="-40% · Kukla &lt;Barbie&gt;" />'));
  assert.ok(html.includes('href="/kampaniya/kukla-barbie-6fb58678/"'));
  assert.match(html, /noindex/);
  assert.ok(html.includes('<script src="/assets/go.js"></script>'));
});

// assets/go.js: a phone without the app counts the invite code, then goes to
// its store with the code in Google Play's install referrer.
async function runGo(search, ua) {
  const { readFileSync } = await import("node:fs");
  const { runInNewContext } = await import("node:vm");
  const calls = { fetch: [], replace: [] };
  const ctx = {
    URLSearchParams,
    JSON,
    location: { search, replace: (u) => calls.replace.push(u) },
    navigator: { userAgent: ua, platform: "Linux", maxTouchPoints: 0 },
    document: { readyState: "complete", getElementById: () => null },
    fetch: (url, opts) => { calls.fetch.push({ url, headers: opts.headers, body: JSON.parse(opts.body) }); return Promise.resolve(); },
    setTimeout: () => {},
  };
  ctx.window = ctx;
  runInNewContext(readFileSync(new URL("../assets/go.js", import.meta.url), "utf8"), ctx);
  ctx.dropyGo("deal");
  await new Promise((r) => setImmediate(r));
  return calls;
}

test("go.js counts a valid invite code and passes it to Google Play", async () => {
  const calls = await runGo("?r=hm68jd", "Mozilla/5.0 (Linux; Android 14)");
  assert.equal(calls.fetch.length, 1);
  assert.deepEqual(calls.fetch[0], { url: "https://api.dropy.az/rest/v1/rpc/record_referral_click", headers: undefined, body: { p_code: "HM68JD", p_platform: "android" } });
  assert.equal(calls.replace.length, 1);
  assert.ok(decodeURIComponent(calls.replace[0]).endsWith("utm_campaign=deal&r=HM68JD"));
});

test("go.js skips counting without a valid code and still redirects", async () => {
  const calls = await runGo("?r=<bad>", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0)");
  assert.equal(calls.fetch.length, 0);
  assert.deepEqual(calls.replace, ["https://apps.apple.com/az/app/id6819821532"]);
});

test("ItemList JSON-LD only links deals that have their own page", () => {
  const rows = Array.from({ length: 30 }, (_, i) => row(`id${String(i).padStart(6, "0")}`, "kontakt", 10 + i));
  const { pages } = buildSite(rows, new Date("2026-11-15T08:00:00Z"));
  for (const [path, html] of Object.entries(pages)) {
    for (const [, url] of html.matchAll(/"url":"https:\/\/dropy\.az(\/kampaniya\/[^"]+)"/g)) {
      assert.ok(pages[url], `${path} links ${url}, which has no page`);
    }
  }
});

test("store title leads with the discount; description names real deals", () => {
  assert.equal(storeTitle("ERA", 50, 43, "Noyabr 2026"), "ERA endirimləri 43%-dək — 50 aksiya (Noyabr 2026) | Dropy.az");
  assert.equal(storeTitle("ERA", 3, 0, "Noyabr 2026"), "ERA endirimləri — 3 aksiya (Noyabr 2026) | Dropy.az");
  const items = [row("a1", "era", 43), row("a2", "era", 20), row("a3", "era", 10)];
  items[0].title = "Samsung Galaxy A55 smartfonu 8/256 GB qara rəngdə yeni model";
  const d = storeDescription("ERA", items, "Noyabr 2026");
  assert.match(d, /^ERA endirimləri, Noyabr 2026: Samsung Galaxy A55 smartfonu 8\/256 GB…? -43%, Məhsul a2 -20% və daha 1 aksiya\./);
});

test("redirect page forwards instantly and names the target as canonical", () => {
  const html = redirectPage("/kampaniya/yeni-ad-1234abcd/");
  assert.match(html, /http-equiv="refresh" content="0; url=\/kampaniya\/yeni-ad-1234abcd\/"/);
  assert.match(html, /rel="canonical" href="https:\/\/dropy\.az\/kampaniya\/yeni-ad-1234abcd\/"/);
});

test("Black Friday page answers when it is, names stores, and every page links to it in season (2026-11-21)", () => {
  const rows = [row(1, "era", 40), { ...row(2, "bravo", 30), event_tag: "black-friday" }];
  const { pages } = buildSite(rows, new Date("2026-11-21T08:00:00Z"));
  const bf = pages["/endirimler/black-friday/"];
  assert.match(bf, /<title>Black Friday 2026 — endirimlər və tarix \| Dropy\.az<\/title>/);
  assert.match(bf, /<h1>Black Friday endirimləri 2026 \(Qara Cümə\)<\/h1>/);
  assert.match(bf, /Black Friday 2026 nə vaxtdır\?/);
  assert.match(bf, /<b>27 noyabr, cümə<\/b>/);
  assert.match(bf, /30 noyabr — Kiber Bazar ertəsi \(Cyber Monday\) günü bitir/);
  assert.match(bf, /Hansı mağazalarda Black Friday endirimi var\?/);
  assert.match(bf, /"dateModified"/);
  assert.ok(!bf.includes("Bakı"));
  assert.ok(!bf.includes('class="season-bar"'), "no bar linking the page to itself");
  for (const path of ["/endirimler/", "/magaza/era/", campaignPath(rows[0])]) {
    assert.match(pages[path], /class="season-bar"><a href="\/endirimler\/black-friday\/">Black Friday 2026 endirimləri — 1 aksiya →/, path);
  }
  const off = buildSite(rows, new Date("2026-12-10T08:00:00Z")).pages;
  assert.ok(!off["/endirimler/"].includes('href="/endirimler/black-friday/"'));
});

const mItem = (i, pct, price, old) => ({
  id: `m${i}`, title: `Məhsul ${i}`, discount_type: "percent", discount_value: pct,
  discount_label: "", price, old_price: old, image_url: i % 2 ? `https://x.test/${i}.jpg` : null, catalog_campaign_id: "L1",
});
const leaflet = (over = {}) => ({ id: "L1", title: "Jurnal", description: "", source_url: null, end_date: "2026-12-02T19:59:59.999+00:00", estimated: false, ...over });
const market = (slug, name, n) => ({
  store: { slug, name, logo_url: "https://x.test/logo.png" },
  total: n,
  catalogs: [leaflet()],
  subcats: [{ name: "Süd məhsulları və yumurta", count: 40 }],
  items: Array.from({ length: Math.min(n, 30) }, (_, i) => mItem(i, 60 - i, 3.49, 9.55)),
});

test("market jurnal pages: title with count and end day, prices, taste only, links between markets (2026-11-28)", () => {
  const now = new Date("2026-11-28T08:00:00Z");
  const { pages, live } = buildJurnal([market("araz-market-seed", "Araz Market", 593), market("bravo-seed", "Bravo", 562), market("empty-seed", "Boş", 0)], now);
  assert.equal(live.length, 2);
  const araz = pages[jurnalPath("araz-market-seed")];
  assert.equal(jurnalPath("araz-market-seed"), "/endirim-jurnali/araz-market/");
  assert.match(araz, /<title>Araz Market endirim jurnalı \(kataloq\) 2 dekabr 2026-dək<\/title>/);
  assert.match(araz, /<h1>Araz Market endirim jurnalı və kataloqu: 2 dekabr 2026-dək<\/h1>/);
  assert.match(araz, /Araz Market endirim jurnalı nə vaxta qədər keçərlidir\?<\/h3>/);
  assert.match(araz, /<b>2 dekabr<\/b> tarixinədək keçərlidir/);
  assert.match(araz, /Hazırda <b>593<\/b> məhsul\. Ən çox: Süd məhsulları və yumurta \(40\)/);
  assert.match(araz, /"@type":"WebPage","name":"Araz Market endirim jurnalı 2026"/);
  assert.match(araz, /<s>9,55 ₼<\/s> <b>3,49 ₼<\/b>/);
  assert.equal(JURNAL_TOP, 1000);
  assert.equal((araz.match(/<article class="card">/g) || []).length, 30, "the fixture has 30 items, under JURNAL_TOP");
  assert.match(araz, /Qalan 563 məhsul Dropy\.az tətbiqində/);
  assert.match(araz, /href="\/a\/\?m=araz-market-seed" rel="nofollow">Bütün 593 məhsulu tətbiqdə aç</);
  assert.match(araz, /href="\/endirim-jurnali\/bravo\/">Bravo <b>562<\/b>/);
  assert.match(araz, /Süd məhsulları və yumurta <b>40<\/b>/);
  assert.ok(!araz.includes("/kampaniya/"), "market items have no deal pages");
  assert.ok(!araz.includes("Bakı"));
  assert.ok(!pages[jurnalPath("empty-seed")], "no page for a market without a live catalog");
  const hub = pages[JURNAL_HUB];
  assert.match(hub, /<h1>Market kataloqları və endirim jurnalları \(Noyabr 2026\)<\/h1>/);
  assert.match(hub, /<title>Market kataloqları və endirim jurnalları \| Dropy\.az<\/title>/);
  assert.match(hub, /cəmi <b>1155<\/b> endirimli məhsul/);
  assert.match(hub, /href="\/endirim-jurnali\/araz-market\/">Araz Market endirim jurnalı<\/a>/);
});

// SEO audit 2026-12-23, issue 14: the printed date range in the title and H1.
test("a catalog's dates are the market's own: from the leaflet's title or description, only when the last day agrees", () => {
  const period = (over) => periodText(catalogPeriod({ ...market("neptun-seed", "Neptun", 30), catalogs: [leaflet(over)] }));
  const dec31 = "2026-12-31T19:59:59.999+00:00";
  assert.equal(period({ title: "Xüsusi Endirimlər 17-31 Dekabr", end_date: dec31 }), "17–31 dekabr 2026");
  assert.equal(period({ title: "Rahat (19 Noyabr - 2 Dekabr)" }), "19 noyabr – 2 dekabr 2026");
  assert.equal(period({ title: "Araz Baba", description: 'Araz Market-in "Araz Baba" endirim jurnalı (17 dekabr – 2 yanvar) — PDF kataloq.', end_date: "2027-01-02T19:59:59.999+00:00" }), "17 dekabr 2026 – 2 yanvar 2027");
  assert.equal(period({ title: "25 dekabr - 5 yanvar", end_date: "2027-01-05T19:59:59.999+00:00" }), "25 dekabr 2026 – 5 yanvar 2027");
  assert.equal(period({ description: "2-3 ədəd alana hədiyyə, 17-31 dekabr", end_date: dec31 }), "17–31 dekabr 2026");
  assert.equal(period({ description: "Yeni il jurnalı", end_date: dec31 }), "31 dekabr 2026-dək", "no first day is made up");
  assert.equal(period({ title: "Endirimlər 4-17 Dekabr", end_date: dec31 }), "31 dekabr 2026-dək", "a title about other dates is not this catalog's range");
  assert.equal(period({ estimated: true }), "", "a guessed end is not shown as a fact");
  assert.equal(periodText(catalogPeriod({ ...market("wolt-market-seed", "Wolt Market", 30), catalogs: [] })), "", "no leaflet, no dates");
});

test("a market with several leaflets takes the dates of the biggest one", () => {
  const m = market("oba-seed", "OBA Market", 30);
  m.items = m.items.map((it, i) => ({ ...it, catalog_campaign_id: i < 5 ? "small" : "L1" }));
  m.catalogs = [leaflet({ id: "small", end_date: "2026-12-12T19:58:59+00:00" }), leaflet({ end_date: "2026-12-06T19:58:59+00:00" })];
  assert.equal(periodText(catalogPeriod(m)), "6 dekabr 2026-dək");
});

test("catalog titles keep the dates and fit 60 characters", () => {
  const at = (start, end) => ({ start, end });
  const d = (day) => `${day}T08:00:00Z`;
  assert.equal(jurnalTitle("OBA", at(d("2026-12-03"), d("2026-12-16")), 2026), "OBA endirim jurnalı (kataloq) 3–16 dekabr 2026 | Dropy.az");
  assert.equal(jurnalTitle("Neptun", at(d("2026-12-17"), d("2026-12-31")), 2026), "Neptun endirim jurnalı (kataloq) 17–31 dekabr 2026");
  assert.equal(jurnalTitle("Araz Market", at(d("2026-12-17"), d("2027-01-02")), 2026), "Araz Market endirim jurnalı (kataloq) 17 dekabr – 2 yanvar");
  assert.equal(jurnalTitle("Wolt Market", at(null, null), 2026), "Wolt Market endirim jurnalı (kataloq) 2026 | Dropy.az");
});

// SEO audit 2026-12-23, issue 2: between two catalogs the Araz, Bravo, Neptun and
// OBA pages stood empty and noindex, up to 32 hours at a time.
test("between two catalogs the last one stays on the page, marked as ended and still indexable", () => {
  const saved = JSON.parse(JSON.stringify({ "bravo-seed": lastCatalog(market("bravo-seed", "Bravo", 30), new Date("2026-12-02T15:00:00Z")) }));
  const now = new Date("2026-12-03T05:15:00Z");
  const { pages, live, ended } = buildJurnal([market("araz-market-seed", "Araz Market", 593)], now, saved);
  assert.deepEqual(live.map((m) => m.store.slug), ["araz-market-seed"]);
  assert.deepEqual(ended.map((m) => m.store.slug), ["bravo-seed"]);
  const p = pages["/endirim-jurnali/bravo/"];
  assert.ok(!p.includes("noindex"));
  assert.match(p, /<title>Bravo endirim jurnalı \(kataloq\) 2 dekabr 2026-dək \| Dropy\.az<\/title>/);
  assert.match(p, /Bu jurnal 2 dekabrda bitib, yenisi gözlənilir\./);
  assert.equal((p.match(/<article class="card">/g) || []).length, 30);
  assert.match(p, /<s>9,55 ₼<\/s> <b>3,49 ₼<\/b>/);
  assert.ok(!p.includes('"@type":"Offer"'), "an ended price is not offered to search engines");
  assert.ok(!p.includes("məhsulu tətbiqdə aç"), "the app shows only live catalogs");
  assert.ok(!/keçərlidir\.|Hazırda <b>/.test(p));
  assert.match(p, /href="\/endirim-jurnali\/araz-market\/">Araz Market <b>593<\/b>/);
  assert.match(pages[JURNAL_HUB], /href="\/endirim-jurnali\/bravo\/"/);
  assert.match(pages[JURNAL_HUB], /2 dekabrda bitib, yenisi gözlənilir/);
  assert.match(pages[JURNAL_HUB], /cəmi <b>593<\/b> endirimli məhsul/, "ended products are not counted");
});

test("the new catalog replaces the ended one, and a market silent for two months is let go", () => {
  const saved = { "bravo-seed": lastCatalog(market("bravo-seed", "Bravo", 30), new Date("2026-12-02T15:00:00Z")) };
  const fresh = buildJurnal([market("bravo-seed", "Bravo", 562)], new Date("2026-12-03T10:15:00Z"), saved);
  assert.equal(fresh.ended.length, 0);
  assert.ok(!fresh.pages["/endirim-jurnali/bravo/"].includes("bitib"));
  const later = buildJurnal([market("araz-market-seed", "Araz Market", 593)], new Date("2027-02-05T10:15:00Z"), saved);
  assert.equal(later.ended.length, 0);
  assert.ok(!later.pages["/endirim-jurnali/bravo/"]);
});

test("a catalog taken down before its last day is not called ended on a future date", () => {
  const saved = { "bravo-seed": lastCatalog(market("bravo-seed", "Bravo", 30), new Date("2026-11-30T15:00:00Z")) };
  const p = buildJurnal([], new Date("2026-12-01T05:15:00Z"), saved).pages["/endirim-jurnali/bravo/"];
  assert.ok(!p.includes("dekabrda bitib"));
  assert.match(p, /Bu jurnal artıq yenilənmir, yenisi gözlənilir\./);
});

test("the store page and the footer keep the link to a catalog that has just ended", () => {
  const { pages } = buildSite([row(1, "bravo", 20, "market")], new Date("2026-12-03T05:15:00Z"), { jurnalStores: new Map([["oba-seed", 40]]), jurnalNames: new Map([["oba-seed", "OBA"], ["bravo-seed", "Bravo"]]) });
  assert.match(pages["/magaza/bravo/"], /href="\/endirim-jurnali\/bravo\/">BRAVO endirim jurnalı →/);
  assert.match(pages["/endirimler/"], /href="\/endirim-jurnali\/bravo\/">Bravo endirim jurnalı<\/a>/);
});

test("store page links its jurnal and the footer links the hub when markets exist", () => {
  const { pages } = buildSite([row(1, "bravo", 20, "market")], new Date("2026-11-28T08:00:00Z"), { jurnalStores: new Map([["bravo-seed", 562]]) });
  assert.match(pages["/magaza/bravo/"], /href="\/endirim-jurnali\/bravo\/">BRAVO endirim jurnalı — 562 məhsul →/);
  assert.match(pages["/endirimler/"], /href="\/endirim-jurnali\/">Market kataloqları və endirim jurnalları<\/a>/);
  assert.ok(!buildSite([row(1, "bravo", 20)], new Date("2026-11-28T08:00:00Z")).pages["/endirimler/"].includes("/endirim-jurnali/"));
});

test("empty jurnal page keeps the URL but is noindex; manat uses comma", () => {
  assert.match(emptyJurnalPage("neptun-seed", "Neptun"), /noindex, follow/);
  assert.equal(manat(12.99), "12,99 ₼");
  assert.equal(manat(null), "");
});

test("catalog buttons: one PDF reads 'Jurnalı yükləyin (PDF)', several show their titles, nofollow to the store's own file", () => {
  const one = catalogLinks([{ title: "Arazın Tıq-Tıq Xanımı", source_url: "https://araz.test/j.pdf", end_date: "2026-12-02T19:59:59Z" }], "Araz Market");
  assert.match(one, /<h2>Araz Market endirim jurnalını vərəqləyin<\/h2>/);
  assert.match(one, /href="https:\/\/araz\.test\/j\.pdf" target="_blank" rel="nofollow noopener">Jurnalı yükləyin \(PDF\)<\/a>/);
  const many = catalogLinks([
    { title: "Bravo- Hiper", source_url: "https://bravo.test/leaflet-5/", end_date: null },
    { title: "Bravo- Super", source_url: "https://bravo.test/s.pdf", end_date: null },
  ], "Bravo");
  assert.match(many, />Hiper jurnalı<\/a>/);
  assert.match(many, />Super jurnalı \(PDF\)<\/a>/);
  assert.match(catalogLinks([{ title: "Rahat Kataloqu (rahat_19_noyabr)", source_url: "https://r.test/a.pdf" }, { title: "Rahat 24-29", source_url: "https://r.test/b.pdf" }], "Rahat"), />Rahat Kataloqu \(PDF\)<\/a>/);
  assert.equal(catalogLinks([], "X"), "");
  assert.equal(catalogLinks([{ title: "bad", source_url: "javascript:alert(1)" }], "X"), "");
  const page = buildJurnal([{ ...market("oba-seed", "OBA Market", 40), catalogs: [{ title: "J", source_url: "https://oba.test/j.pdf", end_date: null }] }], new Date("2026-11-28T08:00:00Z")).pages["/endirim-jurnali/oba/"];
  assert.match(page, /class="catalogs"/);
});

test("photos go through wsrv so iPhone HEIC uploads show in every browser (2026-11-28)", () => {
  assert.match(thumb("https://x.az/a.png", 1080, "jpg"), /&output=jpg&bg=white&/, "a see-through photo gets a white background, not black");
  assert.equal(thumb("https://x.supabase.co/a/1795-heic"), "https://wsrv.nl/?url=https%3A%2F%2Fx.supabase.co%2Fa%2F1795-heic&w=480&we&output=webp&q=78&default=1");
  assert.equal(thumb("/assets/icon.png"), "/assets/icon.png");
  const once = thumb("https://a.test/p.jpg");
  assert.equal(thumb(once), once, "never double-proxied");
  const { pages } = buildSite([row(1, "era", 40)], new Date("2026-10-16T08:00:00Z"));
  assert.match(pages["/magaza/era/"], /<img src="https:\/\/wsrv\.nl\/\?url=https%3A%2F%2Fshop\.az%2F1\.jpg&amp;w=480/);
});

test("SEO audit 2026-11-29: landing deal photos carry the title as alt (was a broken alt=\"\"\")", () => {
  const html = dealsBlock([{ id: "abc12345-x", title: "Robot \"X\"", image_url: "https://a.test/1.jpg", discount_type: "percent", discount_value: 40, stores: { slug: "era", name: "ERA" } }]);
  assert.ok(!html.includes('alt="""'));
  assert.match(html, /alt="Robot &quot;X&quot;"/);
});

test("SEO audit 2026-11-29: every page shares the 1200×630 banner and has Twitter tags", () => {
  const { pages } = buildSite([row(1, "era", 40)], new Date("2026-10-16T08:00:00Z"));
  const hub = pages["/endirimler/"];
  assert.ok(hub.includes(`<meta property="og:image" content="${OG_IMAGE}" />`));
  assert.ok(hub.includes('<meta name="twitter:card" content="summary_large_image" />'));
  assert.ok(hub.includes(`<meta name="twitter:image" content="${OG_IMAGE}" />`));
});

test("SEO audit 2026-11-29: descriptions are cut on a whole word at 160 chars", () => {
  assert.equal(clampDescription("qısa  mətn"), "qısa mətn");
  const long = "Elektronika üzrə 936 aktiv endirim: Texno Home, Kontakt Home, Soliton, Music Gallery, İrşad Electronics, Baku Electronics və digərləri. Real qiymətlər, mağazanın öz saytından.";
  const out = clampDescription(long);
  assert.ok(out.length <= 160, `${out.length}`);
  assert.ok(out.endsWith("…"));
  assert.ok(long.startsWith(out.slice(0, -1)));
});

test("SEO audit 2026-11-29: jurnal ItemList lists only priced products", () => {
  const ld = jurnalItemListLd("Araz endirim jurnalı", [
    { title: "Süd", price: 1.2, image_url: "https://x.test/s.jpg" },
    { title: "Qiymətsiz", price: null },
  ], "/endirim-jurnali/araz-market/");
  const data = JSON.parse(ld.replace(/^<script[^>]*>|<\/script>$/g, ""));
  assert.equal(data.numberOfItems, 1);
  // Google gives product results only to a page about one product (audit 2026-12-23, 4.7).
  assert.deepEqual(data.itemListElement[0], { "@type": "ListItem", position: 1, name: "Süd — 1,20 ₼" });
});

test("store logos: Google favicons are requested at 256 px, other URLs untouched (redesign 2026-11-29)", () => {
  assert.equal(sharperLogo("https://www.google.com/s2/favicons?domain=adishop.az&sz=128"), "https://www.google.com/s2/favicons?domain=adishop.az&sz=256");
  assert.equal(sharperLogo("https://x.supabase.co/store-logos/a/logo?t=1"), "https://x.supabase.co/store-logos/a/logo?t=1");
});

test("store monograms get a stable brand tone", () => {
  assert.equal(monogramTone("Bravo"), monogramTone("Bravo"));
  assert.ok(["coral", "teal", "navy"].includes(monogramTone("Araz Market")));
  const html = storesBlock([{ slug: "x", name: "Xyz Store", items: [{ stores: {} }] }]);
  assert.match(html, /class="store-initials tone-(coral|teal|navy)">XS</);
});

test("every page links each market's jurnal when markets exist (2026-12-05)", () => {
  const { pages } = buildSite([row(1, "bravo", 20, "market")], new Date("2026-12-05T08:00:00Z"), {
    jurnalStores: new Map([["araz-market-seed", 593]]),
    jurnalNames: new Map([["araz-market-seed", "Araz Market"]]),
  });
  assert.match(pages["/endirimler/"], /href="\/endirim-jurnali\/araz-market\/">Araz Market endirim jurnalı<\/a>/);
  assert.match(pages["/magaza/bravo/"], /href="\/endirim-jurnali\/araz-market\/">Araz Market endirim jurnalı<\/a>/);
});

test("Yeni il page: names next year, picks New Year deals by text, linked site-wide in December (2026-12-05)", () => {
  const ny = EVENTS.find((e) => e.tag === "yeni-il");
  assert.equal(ny.day(2026).toISOString().slice(0, 10), "2026-12-31");
  assert.equal(eventInSeason(ny, new Date("2026-11-28T08:00:00Z")), false);
  assert.equal(eventInSeason(ny, new Date("2026-12-05T08:00:00Z")), true);
  assert.equal(eventInSeason(ny, new Date("2027-01-02T08:00:00Z")), true);
  assert.equal(eventInSeason(ny, new Date("2027-01-04T08:00:00Z")), false);
  assert.equal(eventYear(ny, new Date("2027-01-02T08:00:00Z")), 2027, "still last night's New Year");
  const rows = [
    row(1, "era", 40),
    { ...row(2, "bravo", 30), title: "Yeni il hədiyyə dəstləri" },
    { ...row(3, "kontakt", 25), description: "Новогодняя распродажа" },
    { ...row(4, "irshad", 20), title: "Black Friday yeni il qədər", event_tag: "black-friday" },
  ];
  const { pages } = buildSite(rows, new Date("2026-12-05T08:00:00Z"));
  const p = pages["/endirimler/yeni-il/"];
  assert.match(p, /<title>Yeni il endirimləri 2027 — 2 mağaza, 2 təklif \| Dropy\.az<\/title>/);
  assert.match(p, /<h1>Yeni il endirimləri 2027<\/h1>/);
  assert.match(p, /2 mağazada <b>2<\/b> Yeni il endirimi/);
  assert.match(p, /Yeni il endirimləri nə vaxt başlayır\?/);
  assert.match(p, /31 dekabr \(Dünya Azərbaycanlılarının Həmrəyliyi Günü\) və 1–2 yanvar/);
  assert.ok(!p.includes("Bakı"));
  assert.match(pages["/endirimler/"], /class="season-bar"><a href="\/endirimler\/yeni-il\/">Yeni il 2027 endirimləri — 2 aksiya →/);
});

test("every live deal gets its own page, list pages stay capped (2026-12-06)", () => {
  const rows = Array.from({ length: 130 }, (_, i) => row(i + 1, i % 2 ? "era" : "bravo", (i % 60) + 1));
  const { pages, campaigns } = buildSite(rows, new Date("2026-12-06T08:00:00Z"));
  assert.equal(campaigns.length, 130, "no showcase cut");
  for (const c of campaigns) assert.ok(pages[campaignPath(c)], "deal page exists");
  const cat = pages["/endirimler/elektronika/"];
  assert.equal((cat.match(/<article class="card">/g) || []).length, 96);
  assert.match(cat, /Qalan 34 endirim Dropy\.az tətbiqində/);
});

test("deal page opens with a one-sentence answer AI search can quote (2026-12-06)", () => {
  const c = { ...row(1, "era", 20), title: "Tefal çaydan", discount_label: "50 ₼ → 40 ₼", end_date: "2026-12-20T00:00:00Z", end_date_estimated: false };
  const line = answerLine(c, pricePair(c.discount_label), badge(c), true);
  assert.match(line, /Tefal çaydan hazırda .+ mağazasında 50 ₼ əvəzinə <b>40 ₼<\/b> qiymətə satılır/);
  assert.match(line, /20 dekabr 2026 tarixinədək/);
});

test("llms.txt names the site, links hubs, categories, jurnals and stores (2026-12-06)", () => {
  const { categories, stores, campaigns, updated } = buildSite([row(1, "era", 20), row(2, "bravo", 30, "market")], new Date("2026-12-06T08:00:00Z"));
  const txt = llmsTxt({ categories, stores, campaigns, jurnal: [{ store: { slug: "araz-market-seed", name: "Araz Market" }, total: 500 }], updated });
  assert.ok(txt.startsWith("# Dropy.az\n\n> "));
  assert.ok(txt.includes("[Bu günün endirimləri](https://dropy.az/)"));
  assert.ok(txt.includes("[Araz Market endirim jurnalı](https://dropy.az/endirim-jurnali/araz-market/): 500 məhsul"));
  assert.ok(!txt.includes("Bakı"));
});

test("SEO plan 2026-12-16: /endirimler/market/ shows the catalogs' biggest discounts, linked to each catalog", () => {
  const live = buildJurnal([market("araz-market-seed", "Araz Market", 593), market("bravo-seed", "Bravo", 562)], new Date("2026-11-28T08:00:00Z")).live;
  const top = topCatalogItems(live);
  assert.equal(top.length, 50);
  assert.equal(new Set(top.map((it) => it._store.slug)).size, 2, "both markets are in the top 50");
  assert.ok(top[0].discount_value >= top[top.length - 1].discount_value, "biggest discount first");
  const jurnalStores = new Map(live.map((m) => [m.store.slug, m.total]));
  const jurnalNames = new Map(live.map((m) => [m.store.slug, m.store.name]));
  const { pages } = buildSite([row(1, "bravo", 20, "market"), row(2, "kontakt", 30)], new Date("2026-11-28T08:00:00Z"), { jurnalStores, jurnalNames, jurnalTop: top });
  const mp = pages["/endirimler/market/"];
  assert.match(mp, /<h2>Market kataloqlarından ən böyük endirimlər<\/h2>/);
  assert.equal((mp.match(/<a href="\/endirim-jurnali\/(araz-market|bravo)\/">Məhsul \d+<\/a>/g) || []).length, 50);
  assert.match(mp, /href="\/endirim-jurnali\/araz-market\/">Araz Market kataloqu <b>593<\/b>/);
  assert.ok(!pages["/endirimler/elektronika/"].includes("Market kataloqlarından"), "only on the Market page");
});

test("SEO plan 2026-12-16: home has a «Market kataloqları» block; deal sitemap carries each deal's own date", () => {
  const live = buildJurnal([market("bravo-seed", "Bravo", 562)], new Date("2026-11-28T08:00:00Z")).live;
  const html = landingBlock([], [], 0, live);
  assert.match(html, />Market kataloqları<\/h2>/);
  assert.match(html, /href="\/endirim-jurnali\/bravo\/"[^>]*>Bravo kataloqu<\/a>/);
  assert.ok(!landingBlock([], [], 0).includes(">Market kataloqları</h2>"));
  assert.equal(dealLastmod({ start_date: "2026-12-10T00:00:00Z" }, "2026-12-17"), "2026-12-10");
  assert.equal(dealLastmod({ start_date: "2026-12-20", created_at: "2026-12-01T05:00:00Z" }, "2026-12-17"), "2026-12-17", "a future start is capped at today");
  assert.equal(dealLastmod({ created_at: "2026-12-01T05:00:00Z" }, "2026-12-17"), "2026-12-01");
  assert.equal(dealLastmod({}, "2026-12-17"), "2026-12-17");
  const xml = urlsetXml(["/endirimler/", { path: "/kampaniya/x-1/", lastmod: "2026-12-01" }], "2026-12-17");
  assert.match(xml, /<loc>https:\/\/dropy\.az\/endirimler\/<\/loc><lastmod>2026-12-17<\/lastmod>/);
  assert.match(xml, /<loc>https:\/\/dropy\.az\/kampaniya\/x-1\/<\/loc><lastmod>2026-12-01<\/lastmod>/);
});

// Who may read what, as a crawler works it out: the group with its own name, or "*".
test("robots.txt: collectors that train AI are asked to stay away, search is welcome", () => {
  const groups = [];
  let open = false;
  for (const line of robotsTxt().split("\n")) {
    const [, key, value] = /^([\w-]+):\s*(.*)$/.exec(line) ?? [];
    if (key === "User-agent") {
      if (!open) groups.push({ names: [], rules: [] });
      open = true;
      groups.at(-1).names.push(value);
    } else if (key === "Allow" || key === "Disallow") {
      open = false;
      groups.at(-1).rules.push(`${key} ${value}`);
    }
  }
  const rules = (bot) => (groups.find((g) => g.names.includes(bot)) ?? groups.find((g) => g.names.includes("*"))).rules;
  for (const bot of ["GPTBot", "ClaudeBot", "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "Google-Extended", "Applebot-Extended"]) assert.deepEqual(rules(bot), ["Disallow /"], bot);
  for (const bot of ["Googlebot", "bingbot", "YandexBot", "Applebot", "OAI-SearchBot", "PerplexityBot", "anything else"]) assert.deepEqual(rules(bot), ["Allow /", "Disallow /web/"], bot);
  assert.match(robotsTxt(), /^Sitemap: https:\/\/dropy\.az\/sitemap\.xml$/m);
});
