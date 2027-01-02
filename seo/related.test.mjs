import { test } from "node:test";
import assert from "node:assert/strict";
import { related } from "./related.mjs";
import { buildJurnal, buildSite, campaignPath } from "./generate.mjs";

// SEO audit 2026-12-23, issue 3: 7,050 product pages had no link to them, and a
// television was followed by a cable.
const NOW = new Date("2026-12-23T08:00:00Z");
const deal = (i, store, sub, price, over = {}) => ({
  id: `${String(i).padStart(8, "0")}-1`, title: `Mal ${i}`, description: `x: ${price * 2} ₼ → ${price} ₼`, discount_type: "percent", discount_value: "50",
  created_at: "2026-12-01T00:00:00Z", start_date: "2026-12-01T00:00:00Z", end_date: "2027-02-01T00:00:00Z", end_date_estimated: true, source_url: "https://s.test", image_url: "https://s.test/1.jpg",
  subcategory_id: sub, stores: { slug: store, name: store }, categories: { slug: "elektronika", name_az: "Elektronika" }, ...over,
});

test("a television is followed by televisions of about the same price, from different stores", () => {
  const tvs = Array.from({ length: 12 }, (_, i) => deal(i + 1, `s${i % 6}`, "tv", 500 + i * 100));
  const cables = Array.from({ length: 30 }, (_, i) => deal(i + 100, `s${i % 6}`, "kabel", 5 + i));
  const of = related([...cables, ...tvs]);
  const list = of(tvs[5]);
  assert.equal(list.length, 8);
  assert.equal(new Set(list.map((d) => d.id)).size, 8, "nothing twice");
  assert.ok(!list.includes(tvs[5]));
  assert.ok(list.every((d) => d.subcategory_id === "tv"));
  assert.ok(list.slice(0, 4).every((d) => Math.abs(Number(d.title.slice(4)) - 6) <= 4), list.map((d) => d.title).join());
});

test("on a mixed shelf the same kind of product comes first: a case is followed by cases, not chargers", () => {
  const cases = Array.from({ length: 5 }, (_, i) => deal(i + 1, `s${i}`, "aksesuar", 20 + i * 15, { title: `Kabura iPhone ${i}` }));
  const chargers = Array.from({ length: 20 }, (_, i) => deal(i + 50, `s${i % 6}`, "aksesuar", 20 + i, { title: `Şarj cihazı ${i}` }));
  const list = related([...chargers, ...cases])(cases[0]);
  assert.deepEqual(list.slice(0, 4).map((d) => d.title), ["Kabura iPhone 1", "Kabura iPhone 2", "Kabura iPhone 3", "Kabura iPhone 4"]);
});

test("every page gets at least two links from other product pages", () => {
  const deals = [];
  for (let i = 0; i < 400; i++) deals.push(deal(i + 1, `s${i % 7}`, `sub${i % 13}`, 1 + ((i * 37) % 900), i % 50 === 0 ? { unseen: true } : i % 41 === 0 ? { categories: { slug: "geyim", name_az: "Geyim" } } : {}));
  const of = related(deals);
  const links = new Map(deals.map((d) => [d.id, 0]));
  for (const d of deals) for (const o of of(d)) links.set(o.id, links.get(o.id) + 1);
  assert.ok(Math.min(...links.values()) >= 2, `${Math.min(...links.values())}`);
});

test("a gone deal and the same product in another colour are not recommended first; tiny shelves still work", () => {
  const a = deal(1, "s1", "tv", 100, { title: "TV" });
  const twin = deal(2, "s1", "tv", 100, { title: "TV" });
  const gone = deal(3, "s2", "tv", 100, { unseen: true });
  const near = deal(4, "s3", "tv", 140);
  assert.equal(related([a, twin, gone, near])(a)[0], near);
  assert.deepEqual(related([a])(a), []);
  assert.deepEqual(related([a, near])(a), [near]);
  assert.equal(related([deal(1, "s", undefined, 5, { description: "" }), near])(near).length, 1);
});

test("the menu is there on a phone too, and 'endirimlər' always means the home page", () => {
  const { pages } = buildSite([deal(1, "era", "tv", 10), deal(2, "jysk", "tv", 12)], NOW, { jurnalStores: new Map([["bravo", 5]]), jurnalNames: new Map([["bravo", "Bravo"]]) });
  for (const p of ["/endirimler/elektronika/", "/magaza/era/", campaignPath(deal(1, "era", "tv", 10))]) {
    const nav = pages[p].match(/<nav class="nav" aria-label="Əsas menyu">(.*?)<\/nav>/s)[1];
    assert.deepEqual([...nav.matchAll(/href="([^"]+)"[^>]*>([^<]+)</g)].map((m) => `${m[2]} ${m[1]}`), ["Endirimlər /", "Kataloqlar /endirim-jurnali/", "Kampaniyalar /endirimler/", "Mağazalar /magazalar/"], p);
    assert.match(pages[p], /<nav class="crumbs"><a href="\/">Endirimlər<\/a>/, p);
    assert.doesNotMatch(pages[p], /href="\/endirimler\/">(?:Endirimlər|Bu günün)/, p);
  }
  assert.match(pages["/magazalar/"], /href="\/magazalar\/" aria-current="page">Mağazalar</);
  assert.match(pages[campaignPath(deal(1, "era", "tv", 10))], /Endirimlər<\/a> › <a href="\/endirimler\/elektronika\/">Elektronika<\/a> › <span>Mal 1</);
});

test("a catalog page shows the market's other deals itself, no link back to the store page", () => {
  const market = (slug, name) => ({ store: { slug, name }, total: 40, subcats: [{ name: "Süd məhsulları", count: 40 }], items: [{ id: "i1", title: "Süd", old_price: 2, new_price: 1, discount_pct: 50, end_date: "2027-01-05T00:00:00Z", image_url: "https://s.test/1.jpg" }], catalogs: [] });
  const markets = [market("bravo", "Bravo"), market("wolt-market-seed", "Wolt Market")];
  const { pages } = buildJurnal(markets, NOW, {}, new Map([["bravo", [deal(1, "bravo", "market", 10)]]]));
  assert.doesNotMatch(pages["/endirim-jurnali/bravo/"], /href="\/magaza\/bravo\//);
  assert.match(pages["/endirim-jurnali/bravo/"], /<h2>Bravo: digər aksiyalar<\/h2>/);
  assert.ok(pages["/endirim-jurnali/bravo/"].includes(campaignPath(deal(1, "bravo", "market", 10))));
  assert.doesNotMatch(pages["/endirim-jurnali/wolt-market/"], /digər aksiyalar/);
  assert.doesNotMatch(pages["/endirim-jurnali/wolt-market/"], /href="\/magaza\/wolt-market\/"/);
  assert.match(pages["/endirim-jurnali/wolt-market/"], /href="\/endirimler\/market\/">Bütün market endirimləri/);
});
