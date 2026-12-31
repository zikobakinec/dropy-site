import { test } from "node:test";
import assert from "node:assert/strict";
import { brandOf, checkedOn, dealTitle, dealTitles, fetchFacts, liveCount, mainVariants, shortName, specRows, unseenIds } from "./facts.mjs";
import { buildSite, campaignPage, campaignPath, storeIntro } from "./generate.mjs";

// SEO audit 2026-12-23, issues 4, 6, 19, 24 and 25.
const NOW = new Date("2026-12-23T08:00:00Z");
const deal = (id, over = {}) => ({
  id: `${id}${"0".repeat(8 - id.length)}-1`,
  title: "Televizor LG OLED65C5RLA",
  description: "Elit Optimal: 6999,99 ₼ → 4169,99 ₼",
  discount_type: "percent",
  discount_value: "40",
  start_date: "2026-12-01T00:00:00Z",
  created_at: "2026-12-01T00:00:00Z",
  end_date: "2027-02-01T00:00:00Z",
  end_date_estimated: true,
  source_url: "https://elit.test/1",
  image_url: "https://elit.test/1.jpg",
  stores: { slug: "elit-seed", name: "Elit Optimal", logo_url: null },
  categories: { slug: "elektronika", name_az: "Elektronika" },
  ...over,
});
const page = (c) => campaignPage(c, [], NOW.toISOString());
const productLd = (html) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].flatMap((m) => JSON.parse(m[1])).find((x) => x["@type"] === "Product");

test("specRows keeps the store's short facts and drops its sales text", () => {
  assert.deepEqual(specRows("• Brend : Xiaomi\n• Rəng : Glacier Blue\n• Funksiyalar : Böyük görüntü, böyük imkanlar. 2,07 düymlük AMOLED ekran, 9,9 mm qalınlığında korpus və 24 günədək batareya ömrü.\n• Bluetooth : 5.4"), [["Brend", "Xiaomi"], ["Rəng", "Glacier Blue"], ["Bluetooth", "5.4"]]);
  assert.deepEqual(specRows("Məhsul kodu: TM.25; İstehsalçı ölkə: Çin; Güc: 1200 W; Tənzimlənən düymə mövcuddur"), [["Məhsul kodu", "TM.25"], ["İstehsalçı ölkə", "Çin"], ["Güc", "1200 W"]]);
  assert.deepEqual(specRows("Xüsusiyyət: Təsvirlər\nBrend: Apple\nBrend: Apple\nModel: AirPods 5"), [["Brend", "Apple"], ["Model", "AirPods 5"]]);
  assert.deepEqual(specRows("Qiymət: 100 ₼\nƏlaqə: +994 50 000 00 00\nSayt: https://x.az\nRəng: Ağ\nGüc: 5 W"), [["Rəng", "Ağ"], ["Güc", "5 W"]]);
  assert.deepEqual(specRows("Rəng: Ağ"), [], "one fact is not a table");
  assert.deepEqual(specRows(null), []);
  assert.equal(specRows(Array.from({ length: 40 }, (_, i) => `Xassə ${"abcdefghijklmnopqrstuvwxyzəöüğışçABCDEFGH"[i]}: ${i}`).join("\n")).length, 14);
});

test("brandOf names a brand only when the store wrote it", () => {
  assert.equal(brandOf("Brend: LG\nRəng: Ağ"), "LG");
  assert.equal(brandOf("• Brand : Tefal"), "Tefal");
  assert.equal(brandOf("İstehsalçı: Çin\nRəng: Ağ"), undefined);
});

test("checkedOn says the day in Baku", () => {
  assert.equal(checkedOn("2026-12-22T18:00:00Z"), "22 dekabrda");
  assert.equal(checkedOn("2026-04-01T21:00:00Z"), "2 apreldə");
  assert.equal(checkedOn("2026-05-01T08:00:00Z"), "1 mayda");
  assert.equal(checkedOn(null), "");
});

// 54% of product titles were cut in the middle, 1,407 were the same as another.
test("a product title keeps the model code and the price", () => {
  assert.equal(dealTitle(deal("a")), "Televizor LG OLED65C5RLA — 4 169,99 ₼, Elit Optimal");
  assert.equal(dealTitle(deal("a", { title: "Elit Optimal — Televizor LG" })), "Televizor LG — 4 169,99 ₼, Elit Optimal");
  assert.equal(dealTitle(deal("a", { description: "Hədiyyə", title: "Tava dəsti" })), "Tava dəsti — -40%, Elit Optimal");
  assert.equal(dealTitle(deal("a", { description: "", title: "Qış endirimi — 40%-dək endirim" })), "Qış endirimi — 40%-dək endirim, Elit Optimal", "the percent is said once");
  const long = dealTitle(deal("a", { title: "Quraşdırılan qabyuyan maşın BEKO qara rəngli, 15 nəfərlik, 6 proqram BDIN36530" }));
  assert.match(long, /^Quraşdırılan qabyuyan maşın.*… BDIN36530 — 4 169,99 ₼$/);
  assert.ok(long.length <= 60, `${long.length}`);
  assert.equal(shortName("Kapuçino hazırlayan böyük kofe maşını qara 1500W 15BAR", 30), "Kapuçino hazırlayan böyük…");
});

test("names that differ only at the end keep their end, so no two titles are the same", () => {
  const strap = (id, end) => deal(id, { title: `Kəmər Apple Sport Band, Apple Watch üçün, 42/44/45/49 mm, ${end}`, description: "x: 100 ₼ → 69 ₼" });
  const titles = dealTitles([strap("a", "S/M, Sunshine"), strap("b", "M/L, Storm Blue"), deal("c")]);
  assert.equal(titles.get(strap("a").id), "Kəmər Apple Sport Band, Apple… mm, S/M, Sunshine — 69 ₼");
  assert.equal(titles.get(strap("b").id), "Kəmər Apple Sport Band, Apple… mm, M/L, Storm Blue — 69 ₼");
  assert.equal(titles.get(deal("c").id), "Televizor LG OLED65C5RLA — 4 169,99 ₼, Elit Optimal");
  for (const t of titles.values()) assert.ok(t.length <= 60);
});

test("same-named variants of a store at one price point to one main page", () => {
  const list = [deal("c", { title: "Televizor  LG OLED65C5RLA", created_at: "2026-12-03T00:00:00Z" }), deal("b", { created_at: "2026-12-02T00:00:00Z" }), deal("d", { description: "Elit: 10 ₼ → 5 ₼" }), deal("e", { stores: { slug: "o", name: "O" } })];
  const main = mainVariants(list);
  assert.deepEqual([...main], [[list[0].id, list[1]]]);
  const { pages } = buildSite(list, NOW);
  const canonical = (c) => pages[campaignPath(c)].match(/rel="canonical" href="https:\/\/dropy\.az([^"]+)"/)[1];
  assert.equal(canonical(list[0]), campaignPath(list[1]));
  assert.equal(canonical(list[2]), campaignPath(list[2]));
});

test("the product page shows facts, photos and the day the price was checked", () => {
  const html = page(deal("a", { details: "Brend: LG\nEkran: 65 düym\nTezlik: 120 Hz", image_urls: ["https://elit.test/1-big.jpg", "https://elit.test/2.jpg", "javascript:x", "https://elit.test/3.jpg"], last_verified_at: "2026-12-22T18:00:00Z" }));
  assert.match(html, /<h2>Xüsusiyyətləri<\/h2>/);
  assert.match(html, /<tr><th scope="row">Ekran<\/th><td>65 düym<\/td><\/tr>/);
  assert.match(html, /Qiymət 22 dekabrda yoxlanılıb/);
  assert.equal((html.match(/class="photo"/g) || []).length, 3);
  assert.match(html, /class="deal-img"><img src="[^"]*1-big\.jpg/, "the gallery's first photo is the same one, larger: it is not shown twice");
  assert.match(html, /<meta name="description" content="Televizor LG OLED65C5RLA 6 999,99 ₼ əvəzinə 4 169,99 ₼ \(-40%\), Elit Optimal\. Ekran: 65 düym, Tezlik: 120 Hz\. Yoxlanılıb: 22 dekabr\."/);
  const ld = productLd(html);
  assert.deepEqual(ld.brand, { "@type": "Brand", name: "LG" });
  assert.equal(ld.image.length, 3);
  assert.deepEqual(ld.additionalProperty[1], { "@type": "PropertyValue", name: "Ekran", value: "65 düym" });
  assert.equal(ld.offers.price, "4169.99");
});

test("the store's one-line note is shown only when it adds something", () => {
  assert.ok(!page(deal("a", { description: 'Elit Optimal-da "Televizor LG OLED65C5RLA" — 6999.99 ₼ → 4169.99 ₼.' })).includes('class="desc"'));
  assert.ok(page(deal("a", { description: "6999.99 ₼ → 4169.99 ₼. Televizoru alana divar tutacağı hədiyyə, quraşdırma pulsuz, kampaniya yalnız mağazalarda keçərlidir." })).includes('class="desc"'));
});

test("nothing is claimed that we do not know: no brand, no stock, no empty table", () => {
  const html = page(deal("a"));
  const ld = productLd(html);
  assert.equal(ld.brand, undefined);
  assert.equal(ld.offers.availability, undefined);
  assert.ok(!html.includes("Xüsusiyyətləri"));
  assert.ok(!html.includes("yoxlanılıb"));
  assert.ok(!html.includes('class="photo"'), "one photo needs no gallery");
});

test("list cards carry the old and the new price", () => {
  const { pages } = buildSite([deal("a", { last_verified_at: "2026-12-22T18:00:00Z" })], NOW);
  for (const p of ["/endirimler/", "/endirimler/elektronika/", "/magaza/elit/"]) {
    assert.match(pages[p], /<span class="price"><s>6 999,99 ₼<\/s> <b>4 169,99 ₼<\/b><\/span>/, p);
    assert.match(pages[p], /<span class="ends">Yoxlanılıb: 22 dekabr<\/span>/, p);
  }
});

test("a deal the last check did not find goes to the end of every list", () => {
  const gone = deal("a", { title: "Kabel", discount_value: "89", unseen: true });
  const { pages } = buildSite([gone, deal("b", { title: "Çaydan" })], NOW);
  for (const p of ["/endirimler/", "/endirimler/elektronika/", "/magaza/elit/"]) assert.ok(pages[p].indexOf(">Çaydan</a></h3>") < pages[p].indexOf(">Kabel</a></h3>"), p);
});

// "Bravo-in", "Kontakt Home-in": a wrong ending on about 8,500 pages.
test("a store's name never gets a guessed ending, and each store has its own facts", () => {
  const { pages } = buildSite([deal("a", { last_verified_at: "2026-12-22T18:00:00Z" }), deal("b", { title: "Saat", description: "Elit: 20 ₼ → 10 ₼", categories: { slug: "geyim", name_az: "Geyim və ayaqqabı" } })], NOW);
  for (const [p, html] of Object.entries(pages)) assert.doesNotMatch(html, /Elit Optimal-(?:in|ın|un|ün|da|də|dan|dən)/, p);
  assert.doesNotMatch(pages[campaignPath(deal("a"))], /₼(?:<\/b>)?-[aə]/);
  const intro = storeIntro("Elit Optimal", [deal("a", { last_verified_at: "2026-12-22T18:00:00Z" }), deal("b", { description: "Elit: 20 ₼ → 10 ₼", categories: { slug: "geyim", name_az: "Geyim və ayaqqabı" } })]);
  assert.match(intro, /Elit Optimal mağazasının endirimləri bölmələr üzrə: Elektronika \(1\), Geyim və ayaqqabı \(1\)\. Orta endirim 40%, ən aşağı qiymət 10 ₼, ən yüksək 4 169,99 ₼\. Qiymətlər son dəfə 22 dekabrda yoxlanılıb\./);
});

test("facts are read page by page; a day without checks looks further back", async () => {
  const asked = [];
  const get = async (url, init) => {
    assert.ok(url.startsWith("https://api.dropy.az/rest/v1/campaigns?"), url);
    assert.equal(init.headers["x-dropy-key"], "our-key");
    const q = new URL(url).searchParams;
    asked.push(q);
    const from = Number(q.get("offset"));
    return { ok: true, json: async () => Array.from({ length: Math.max(0, Math.min(500, Number(q.get("limit")), 2500 - from)) }, (_, i) => ({ id: `x${from + i}`, details: "d" })) };
  };
  const env = { FEED_KEY: "our-key" };
  const facts = await fetchFacts({ rows: 2500, now: NOW, env, get });
  assert.equal(facts.size, 2500, "the API gives at most 500 rows a call");
  await assert.rejects(fetchFacts({ rows: 4000, now: NOW, env, get }), /2500 of 4000/, "half-read facts would mark live deals as gone");
  assert.equal(asked[0].get("is_market_item"), "is.false");
  assert.equal(await fetchFacts({ rows: 1, env: {} }), null);
  await assert.rejects(fetchFacts({ rows: 10, env, get: async () => ({ ok: false, status: 503 }) }), /HTTP 503/);

  const at = (h) => new Date(NOW - h * 3600_000).toISOString();
  const live = [{ id: "a", last_verified_at: at(5) }, { id: "b", last_verified_at: at(25) }, { id: "c", last_verified_at: at(30) }, { id: "d" }];
  assert.deepEqual([...unseenIds(live, NOW)], ["c", "d"]);
  assert.deepEqual([...unseenIds([{ id: "a", last_verified_at: at(30) }, { id: "b", last_verified_at: at(31) }, { id: "c", last_verified_at: at(80) }], NOW)], ["c"], "most look unseen: the check did not run today");
});

test("liveCount leaves out deals that ended after the feed was built", () => {
  const now = new Date("2027-01-01T00:30:00Z");
  const rows = [{ end_date: "2026-12-31T20:00:00Z" }, { end_date: "2027-01-05T20:00:00Z" }, { end_date: null }, {}];
  assert.equal(liveCount(rows, now), 3);
});
