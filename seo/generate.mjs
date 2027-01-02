// Builds dropy.az's indexable discount pages from the live feed, so a Google
// search for "endirim", "<mağaza> endirim" or "<kateqoriya> endirimləri" can
// land on Dropy and send people to the app (user ask, 2026-10-16).
//
// Source: the public feed at api.dropy.az (the same rows the app shows — only
// approved, not-yet-ended campaigns; no key needed). Output, all regenerated
// on every run:
//   /endirimler/                 all of today's deals (hub)
//   /endirimler/<kateqoriya>/    one page per category
//   /magazalar/                  every store with a page
//   /magaza/<slug>/              one page per store
//   /kampaniya/<ad>-<id>/        one page per campaign (kept 30 days after it ends)
//   /endirimler/11-11/, /endirimler/black-friday/, /endirimler/yeni-il/   shopping-event pages (EVENTS)
//   /endirim-jurnali/, /endirim-jurnali/<market>/   market catalog pages (needs FEED_KEY)
//   /sitemap.xml, /robots.txt
// and a marked block of internal links + structured data in /index.html.
//
// A store that once had a page keeps it (seo/stores.json) with an "aktiv
// endirim yoxdur" state, so a URL Google already indexed never turns into a 404.
//
// Run: node seo/generate.mjs   (Node 20+, no dependencies)

import { mkdirSync, readFileSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { brandOf, checkedOn, database, dealTitle, dealTitles, fetchFacts, mainVariants, specRows, unseenIds } from "./facts.mjs";
import { appFonts, appStylesheet, homePage } from "./home.mjs";
import { freshness } from "./fresh.mjs";
import { pastEnd, pastStore, usefulPast } from "./past.mjs";
import { related } from "./related.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
export const SITE = "https://dropy.az";
export const PLAY_URL = "https://play.google.com/store/apps/details?id=az.endirim.aqreqatoru";
// The same for a button on the site: Play's report then names the site (2026-12-25).
export const PLAY_LINK = `${PLAY_URL}&amp;referrer=utm_source%3Ddropy.az%26utm_medium%3Dweb`;
// The app is Azerbaijan-only on the App Store: without /az/ the link shows "not found" elsewhere.
export const APP_STORE_URL = "https://apps.apple.com/az/app/id6819821532";
const FEED_SELECT =
  "id,title,description,discount_type,discount_value,discount_label,start_date,end_date,end_date_estimated,created_at,source_url,image_url,event_tag,stores(slug,name,logo_url),categories(slug,name_az)";
const HUB_LIMIT = 60;
// Until the site carries its own ads (AdSense), it shows a taste of each shelf,
// not the whole catalog: a visitor who sees every deal on the web has no reason
// to open the app (user, 2026-10-29). Search traffic comes from store and
// category pages ("rahat market endirim", "era electronics"), so those stay,
// each with its best few deals and "the rest is in the app". Only deals shown
// somewhere get a /kampaniya/ page. FULL_CATALOG = true publishes everything.
// 2026-12-06 (user: "endirim yazanda dropy.az 1-ci səhifədə çıxsın"): a product
// searched by name found nothing on dropy.az — only ~8% of live deals had a
// page. Now every live deal gets an indexable /kampaniya/ page; list pages
// still show at most LIST_CAP cards each so they stay light.
const FULL_CATALOG = true;
const LIST_CAP = 96;
const SHOWCASE_LIMIT = 20;
const PAGE_TOP = 5;
const ENDED_KEEP_DAYS = 30;

// Shopping-event pages (11.11 plan, 2026-11-01). Each page always exists, so
// Google can index it before the day; it fills itself with the campaigns the
// ingestion tagged campaigns.event_tag = tag (migration 0088). `day` is the
// event's date for a year; the hub links the page from `from` days before
// until `to` days after it.
export const EVENTS = [
  {
    tag: "11-11",
    slug: "11-11",
    name: "11.11",
    day: (y) => new Date(Date.UTC(y, 10, 11)),
    from: 10,
    to: 1,
    about:
      "11 noyabr (11.11) ilin ən böyük onlayn alış-veriş günlərindən biridir. Bu tarixdə mağazalar bir günlük və ya bir neçə günlük xüsusi endirimlər, promo kodlar və aksiyalar keçirir: elektronika, geyim, kosmetika, ev əşyaları və daha çox.",
  },
  {
    tag: "black-friday",
    slug: "black-friday",
    name: "Black Friday",
    alt: "Qara Cümə",
    // Searches like "black friday 2026 nə vaxtdır" (2026-11-21): the page answers them in text.
    followUp: { name: "Kiber Bazar ertəsi (Cyber Monday)", days: 3 },
    // The Friday after the fourth Thursday of November.
    day: (y) => {
      const first = new Date(Date.UTC(y, 10, 1)).getUTCDay();
      return new Date(Date.UTC(y, 10, 1 + ((4 - first + 7) % 7) + 21 + 1));
    },
    from: 12,
    to: 3,
    about:
      "Black Friday (Qara Cümə) noyabrın son cüməsidir və ilin ən böyük endirim mövsümünü açır. Mağazalar bu günlərdə elektronika, geyim, məişət texnikası və digər məhsullarda ilin ən böyük endirimlərini edir; bəzi aksiyalar bütün həftə davam edir.",
  },
  {
    // 2026-12-05: Google needs weeks to rank a new page, so it goes live a month
    // ahead. The DB tags no New Year campaigns (no migration for it), so the
    // page picks them by text (`match`). People search the coming year
    // ("yeni il 2027"), hence yearOffset.
    tag: "yeni-il",
    slug: "yeni-il",
    name: "Yeni il",
    yearOffset: 1,
    // Nobody asks when New Year is, so the title says what the page has instead of "tarix".
    knownDate: true,
    day: (y) => new Date(Date.UTC(y, 11, 31)),
    from: 30,
    to: 2,
    match: /yeni\s*il|new\s*year|новогодн|нов(ый|ым)\s*год|y[ıi]lba[şs][ıi]|milad|christmas|рождеств/i,
    when: (year) =>
      `Yeni il gecəsi 31 dekabrdır. Azərbaycanda 31 dekabr (Dünya Azərbaycanlılarının Həmrəyliyi Günü) və 1–2 yanvar bayram günləridir. Mağazalar Yeni il endirimlərini adətən dekabrın ortasından başladır, bəziləri yanvarın ilk günlərinədək davam etdirir; bu səhifə hər gün yenilənir.`,
    about:
      "Yeni il ərəfəsi hədiyyə və bayram alış-verişinin ən qızğın vaxtıdır. Mağazalar dekabrda elektronika, geyim, kosmetika, oyuncaq, ev əşyaları və bayram süfrəsi üçün məhsullarda xüsusi endirimlər, hədiyyə dəstləri və aksiyalar keçirir.",
  },
];

/** The year an event page names: Yeni il in December 2026 is "Yeni il 2027". */
export function eventYear(ev, now = new Date()) {
  return eventDay(ev, now).getUTCFullYear() + (ev.yearOffset ?? 0);
}

/** The DB's event_tag, or for an event the DB does not tag, a text match. */
export function inEvent(ev, c) {
  if (c.event_tag === ev.tag) return true;
  if (!ev.match || c.event_tag) return false;
  return ev.match.test(`${c.title ?? ""} ${c.description ?? ""}`);
}

/**
 * The event day this page is about (Baku calendar): this year's, or last
 * year's while its season still runs (Yeni il on 2 January).
 */
export function eventDay(ev, now = new Date()) {
  const baku = new Date(now.getTime() + 4 * 3600_000);
  const y = baku.getUTCFullYear();
  const prev = ev.day(y - 1);
  return baku.getTime() < prev.getTime() + (ev.to + 1) * 24 * 3600_000 ? prev : ev.day(y);
}

/** "before" until the event day ends (Baku time), "after" from then on. */
export function eventPhase(ev, now = new Date()) {
  const baku = new Date(now.getTime() + 4 * 3600_000);
  const end = eventDay(ev, now).getTime() + 24 * 3600_000 + (ev.to - 1) * 24 * 3600_000;
  return baku.getTime() < end ? "before" : "after";
}

/** True while the hub should point at the event page. */
export function eventInSeason(ev, now = new Date()) {
  const baku = new Date(now.getTime() + 4 * 3600_000);
  const day = eventDay(ev, now).getTime();
  const t = baku.getTime();
  return t >= day - ev.from * 24 * 3600_000 && t < day + (ev.to + 1) * 24 * 3600_000;
}

const AZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"];

/** "Noyabr 2026" (Baku calendar): titles carry the current month (SEO, 2026-11-10). */
export function monthYear(now = new Date()) {
  const d = new Date(now.getTime() + 4 * 3600_000);
  const m = AZ_MONTHS[d.getUTCMonth()];
  return `${m[0].toLocaleUpperCase("az")}${m.slice(1)} ${d.getUTCFullYear()}`;
}

// A store × category page exists only with this many live deals, so it is
// never a near-empty page (programmatic SEO, 2026-11-10).
export const STORE_CAT_MIN = 4;

// Links to the strongest pages, set by buildSite() and shown in every footer
// and on the landing: internal links from the home page (position 2) lift them.
let popularLinks = [];
// In-season event links shown at the top of every generated page (Black Friday
// 2026-11-21): a site-wide internal link is the strongest on-site signal we
// can give the event page before the day.
let seasonLinks = [];
// Ids of the deals that get a /kampaniya/ page this run (null = all of them).
// ItemList JSON-LD may only point at those: it used to list every deal of a
// store, and Google followed ~1,100 of those URLs into 404s (Search Console,
// 2026-11-15) because only the showcase deals have pages.
let pageIds = null;

export function esc(s) {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** JSON for a <script type="application/ld+json"> block — never lets "</script>" through. */
export function jsonLd(data) {
  return `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, "\\u003c")}</script>`;
}

/** Baku calendar date ("16 oktyabr 2026") for a timestamp. */
export function azDate(iso) {
  const d = new Date(new Date(iso).getTime() + 4 * 3600_000);
  return `${d.getUTCDate()} ${AZ_MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
}

/** The short badge a card shows: "-50%", "-30 ₼", or the store's own label. */
export function badge(c) {
  const v = Number(c.discount_value);
  if (c.discount_type === "percent" && v > 0) return `-${Math.round(v)}%`;
  if (c.discount_type === "amount" && v > 0) return `-${v} ₼`;
  const label = (c.discount_label ?? "").trim();
  return label && label.length <= 22 ? label : "Endirim";
}

export function percentOf(c) {
  return c.discount_type === "percent" ? Number(c.discount_value) || 0 : 0;
}

/** One store at a time (biggest discount first within each), so no single catalog fills a page. */
export function spreadByStore(items) {
  const queues = new Map();
  for (const c of [...items].sort((a, b) => percentOf(b) - percentOf(a))) {
    const key = c.stores?.slug ?? "";
    if (!queues.has(key)) queues.set(key, []);
    queues.get(key).push(c);
  }
  const out = [];
  while (out.length < items.length) {
    for (const q of queues.values()) {
      const next = q.shift();
      if (next) out.push(next);
    }
  }
  return seenFirst(out);
}

/** Deals the store's last check did not find go last (`unseen`, set in main()). */
function seenFirst(items) {
  return [...items.filter((c) => !c.unseen), ...items.filter((c) => c.unseen)];
}

/** Public URL segment for a store: internal "-seed" suffixes stay out of the address. */
export function urlSlug(slug) {
  return String(slug ?? "").replace(/-seed$/, "");
}

// A market has one page, its catalog: the store page with its 1–5 deals competed
// with it for the same words (SEO audit 2026-12-23, issue 7).
let marketStores = new Set();

/** Where links to a store go. */
export function storePath(slug) {
  return marketStores.has(slug) ? jurnalPath(slug) : storeAddress(slug);
}

/** A store's own address, also when it only forwards. */
function storeAddress(slug) {
  return `/magaza/${urlSlug(slug)}/`;
}

const AZ_LATIN = { ə: "e", ı: "i", ö: "o", ü: "u", ş: "s", ç: "c", ğ: "g", i̇: "i" };

/** URL-safe, readable slug from an Azerbaijani title ("Qadın köynəyi" → "qadin-koyneyi"). */
export function slugify(text) {
  return String(text ?? "")
    .toLocaleLowerCase("az")
    .replace(/[əıöüşçğ]/g, (ch) => AZ_LATIN[ch] ?? ch)
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");
}

/** Stable page path for a campaign: readable title slug + the id's first 8 chars. */
export function campaignPath(c) {
  const slug = slugify(c.title);
  return `/kampaniya/${slug ? `${slug}-` : ""}${String(c.id).slice(0, 8)}/`;
}

/** Old → new price from a "1800 ₼ → 1650 ₼" label, or undefined. */
export function pricePair(text) {
  const m = String(text ?? "").match(/([\d][\d\s.,]*)\s*(?:₼|AZN)?\s*→\s*([\d][\d\s.,]*)/i);
  if (!m) return undefined;
  const num = (s) => {
    let t = s.replace(/\s/g, "").replace(/[.,]$/, "");
    if (/,\d{1,2}$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
    else t = t.replace(/,/g, "");
    return Number(t);
  };
  const oldPrice = num(m[1]);
  const newPrice = num(m[2]);
  return Number.isFinite(oldPrice) && Number.isFinite(newPrice) && newPrice > 0 && newPrice < oldPrice ? { oldPrice, newPrice } : undefined;
}

/** { oldPrice, newPrice } of a deal: as the store wrote it, else the two price columns. */
export function pricesOf(c) {
  const written = pricePair(c.discount_label) ?? pricePair(c.description);
  if (written) return written;
  const [oldPrice, newPrice] = [Number(c.old_price), Number(c.price)];
  return newPrice > 0 && newPrice < oldPrice ? { oldPrice, newPrice } : undefined;
}

const priceHtml = (prices) => `<s>${manat(prices.oldPrice)}</s> <b>${manat(prices.newPrice)}</b>`;

// Photos go through wsrv.nl, like the app (apps/mobile/src/lib/image-url.ts):
// store owners upload straight from iPhones, and a HEIC original (~1 MB) shows
// as a broken image in every browser except Safari (A'Fandy cards, user
// screenshot 2026-11-28); wsrv decodes it and serves a small WebP/JPEG.
// `default=1` falls back to the original when the proxy can't fetch it.
const IMAGE_PROXY = "https://wsrv.nl/";

/** Resized, browser-safe URL for a remote photo; local paths pass through. */
export function thumb(url, w = 480, format = "webp") {
  if (!isHttpUrl(url) || url.startsWith(IMAGE_PROXY)) return url;
  return `${IMAGE_PROXY}?url=${encodeURIComponent(url)}&w=${w}&we&output=${format}${format === "jpg" ? "&bg=white" : ""}&q=78&default=1`;
}

export function isHttpUrl(u) {
  return typeof u === "string" && /^https?:\/\//i.test(u);
}

// ---------- page chrome ----------

// 1200×630 share banner (SEO audit 2026-11-29): the 192 px app icon showed as a
// tiny thumbnail when a page was shared on WhatsApp / Facebook / X.
export const OG_IMAGE = `${SITE}/assets/og-image.png`;

/** Google cuts a snippet at ~160 chars: longer ones end on a whole word + "…". */
export function clampDescription(text, max = 160) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max - 1).replace(/[\s,.;:—-]+\S*$/, "")}…`;
}

/** Google cuts a title at ~60 characters. What matters least goes first: the month, the store after "|", the counts; the price stays. */
export function fitTitle(title, max = 60) {
  const suffix = " | Dropy.az";
  const end = title.endsWith(suffix) ? suffix : "";
  const room = max - end.length;
  let body = title.slice(0, title.length - end.length);
  const long = () => body.length > room;
  if (long()) body = body.replace(/ \(\p{L}+ \d{4}\)/u, "");
  if (long()) body = body.replace(/ \| .*$/, "");
  const cut = (text, n) => (text.length <= n ? text : `${text.slice(0, n - 1).replace(/[\s,.;:—-]+\S*$/, "")}…`);
  if (long()) {
    const i = body.lastIndexOf(" — ");
    let first = i > 0 ? body.slice(0, i) : body;
    let last = i > 0 ? body.slice(i) : "";
    if (!last.includes("₼")) last = last.replace(/, .*$/, "");
    if (first.length + last.length > room && !/[₼%]/.test(last)) last = "";
    if (last.length > room / 2) last = "";
    body = cut(first, room - last.length) + last;
  }
  return body + end;
}

// Each word has one page (audit 2026-12-23, 6.6): "endirimlər" is always "/".
const MENU = [
  { name: "Endirimlər", path: "/" },
  { name: "Kataloqlar", path: "/endirim-jurnali/" },
  { name: "Kampaniyalar", path: "/endirimler/" },
  { name: "Mağazalar", path: "/magazalar/" },
];

function head({ title: rawTitle, description: rawDescription, path, canonical = path, extra = "", image = OG_IMAGE, dealId = "" }) {
  const title = fitTitle(rawTitle);
  const description = clampDescription(rawDescription);
  return `<!DOCTYPE html>
<html lang="az">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(title)}</title>
    <meta name="description" content="${esc(description)}" />
    <link rel="canonical" href="${SITE}${canonical}" />
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(description)}" />
    <meta property="og:url" content="${SITE}${path}" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${esc(image)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(title)}" />
    <meta name="twitter:description" content="${esc(description)}" />
    <meta name="twitter:image" content="${esc(image)}" />
    <meta name="google-play-app" content="app-id=az.endirim.aqreqatoru" />
    <link rel="icon" href="/assets/icon.png" />
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700;800&family=Fraunces:wght@600;700;800&display=swap" rel="stylesheet" />
    <link rel="stylesheet" href="/assets/seo.css" />
    <script src="/assets/count.js" defer></script>
${extra}  </head>
  <body${dealId ? ` data-deal="${esc(dealId)}"` : ""}>
    <header class="top">
      <div class="wrap top-row">
        <a class="brand" href="/"><img src="/assets/icon.png" alt="" width="32" height="32" /><span>Dropy.az</span></a>
        <nav class="nav" aria-label="Əsas menyu">${MENU.filter((m) => m.path !== "/endirim-jurnali/" || popularLinks.some((l) => l.path === m.path)).map((m) => `<a href="${m.path}"${m.path === path ? ' aria-current="page"' : ""}>${m.name}</a>`).join("")}</nav>
        <a class="btn btn-sm" href="/yukle/">Tətbiqi yükləyin</a>
      </div>
    </header>
    <main class="wrap">
${seasonLinks.filter((l) => l.path !== path).map((l) => `      <p class="season-bar"><a href="${l.path}">${esc(l.name)} →</a></p>
`).join("")}`;
}

function appBanner() {
  return `      <section class="app-banner">
        <div>
          <strong>Bütün endirimlər bir tətbiqdə</strong>
          <p>Sevdiyiniz mağazaları izləyin, yeni endirim çıxanda bildiriş alın. Pulsuz.</p>
        </div>
        <div class="stores">
          <a class="btn" href="${PLAY_LINK}" rel="noopener">Google Play-dən yükləyin</a>
          <a class="btn" href="${APP_STORE_URL}" rel="noopener">App Store-dan yükləyin</a>
        </div>
      </section>
`;
}

function foot(updatedIso) {
  return `    </main>
    <footer class="foot">
      <div class="wrap">
        <p>Dropy.az mağazaların öz saytlarındakı aktual endirimləri toplayır. Endirimin şərtləri və qiyməti mağazanın öz səhifəsindədir. Yenilənib: ${esc(azDate(updatedIso))}.</p>
${popularLinks.length ? `        <p class="popular">${popularLinks.map((l) => `<a href="${l.path}">${esc(l.name)}</a>`).join(" · ")}</p>\n` : ""}        <p><a href="/">Endirimlər</a> · <a href="/endirimler/">Kampaniyalar</a> · <a href="/magazalar/">Mağazalar</a> · <a href="/destek/">Dəstək</a> · <a href="https://legal.dropy.az">Məxfilik</a></p>
      </div>
    </footer>
  </body>
</html>
`;
}

function breadcrumbs(trail) {
  const html = trail
    .map((t, i) => (i < trail.length - 1 ? `<a href="${t.path}">${esc(t.name)}</a>` : `<span>${esc(t.name)}</span>`))
    .join(" › ");
  const ld = jsonLd({
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: trail.map((t, i) => ({ "@type": "ListItem", position: i + 1, name: t.name, item: `${SITE}${t.path}` })),
  });
  return { html: `      <nav class="crumbs">${html}</nav>\n`, ld };
}

function card(c, { showStore = true } = {}) {
  const store = c.stores ?? {};
  const img = isHttpUrl(c.image_url) ? c.image_url : isHttpUrl(store.logo_url) ? store.logo_url : "/assets/icon.png";
  const href = campaignPath(c);
  const prices = pricesOf(c);
  const ends = c.end_date && !c.end_date_estimated ? `Son tarix: ${esc(azDate(c.end_date))}` : c.last_verified_at ? `Yoxlanılıb: ${azDay(c.last_verified_at)}` : "";
  return `        <article class="card">
          <a class="card-img" href="${esc(href)}"><img src="${esc(thumb(img))}" alt="${esc(c.title)}" loading="lazy" referrerpolicy="no-referrer" /><span class="badge">${esc(badge(c))}</span></a>
          <div class="card-body">
            ${showStore ? `<a class="store" href="${esc(storePath(store.slug))}">${esc(store.name)}</a>` : ""}
            <h3><a href="${esc(href)}">${esc(c.title)}</a></h3>
            ${prices ? `<span class="price">${priceHtml(prices)}</span>` : ""}
            ${ends ? `<span class="ends">${ends}</span>` : ""}
          </div>
        </article>
`;
}

function grid(items, opts) {
  return `      <div class="grid">\n${items.map((c) => card(c, opts)).join("")}      </div>\n`;
}

function itemListLd(name, items) {
  const listed = items.filter((c) => !pageIds || pageIds.has(c.id)).slice(0, 100);
  return jsonLd({
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    numberOfItems: listed.length,
    itemListElement: listed.map((c, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${c.title} — ${badge(c)}`,
      url: `${SITE}${campaignPath(c)}`,
    })),
  });
}

function chips(links) {
  return `      <div class="chips">${links.map((l) => `<a href="${l.path}">${esc(l.name)} <b>${l.count}</b></a>`).join("")}</div>\n`;
}

function write(path, html) {
  const file = join(ROOT, path, "index.html");
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
}

// ---------- pages ----------

export function buildSite(rows, now = new Date(), { jurnalStores = new Map(), jurnalNames = new Map(), jurnalTop = [] } = {}) {
  const updated = now.toISOString();
  marketStores = new Set(jurnalNames.keys());
  const campaigns = rows.filter((c) => c.stores?.slug && c.categories?.slug && c.title);

  const byCategory = new Map();
  const byStore = new Map();
  for (const c of campaigns) {
    const cat = c.categories.slug;
    if (!byCategory.has(cat)) byCategory.set(cat, { slug: cat, name: c.categories.name_az ?? cat, items: [] });
    byCategory.get(cat).items.push(c);
    const st = c.stores.slug;
    if (!byStore.has(st)) byStore.set(st, { slug: st, name: c.stores.name ?? st, items: [] });
    byStore.get(st).items.push(c);
  }
  const categories = [...byCategory.values()].sort((a, b) => b.items.length - a.items.length);
  const stores = [...byStore.values()].sort((a, b) => a.name.localeCompare(b.name, "az"));
  const catLinks = categories.map((c) => ({ path: `/endirimler/${c.slug}/`, name: c.name, count: c.items.length }));
  const pages = {};
  const best = (items) => [...items].sort((a, b) => percentOf(b) - percentOf(a)).slice(0, PAGE_TOP);
  const hubDeals = spreadByStore(campaigns).slice(0, FULL_CATALOG ? HUB_LIMIT : SHOWCASE_LIMIT);
  const shownById = new Map(hubDeals.map((c) => [c.id, c]));
  for (const st of stores) for (const c of best(st.items)) shownById.set(c.id, c);
  for (const cat of categories) for (const c of spreadByStore(cat.items).slice(0, PAGE_TOP)) shownById.set(c.id, c);
  const eventItems = new Map(EVENTS.map((ev) => [ev.tag, spreadByStore(campaigns.filter((c) => inEvent(ev, c)))]));
  for (const items of eventItems.values()) for (const c of items.slice(0, SHOWCASE_LIMIT)) shownById.set(c.id, c);
  const seasonal = EVENTS.filter((ev) => eventInSeason(ev, now));
  const month = monthYear(now);

  // Store × category ("Kontakt Home telefon endirimləri"): long-tail searches
  // with buyers ready to buy and almost no competition.
  const storeCats = [];
  for (const st of stores) {
    const groups = new Map();
    for (const c of st.items) {
      if (!groups.has(c.categories.slug)) groups.set(c.categories.slug, { cat: c.categories, items: [] });
      groups.get(c.categories.slug).items.push(c);
    }
    for (const g of groups.values()) {
      // All of a store's deals in one category = the store page itself; a copy would be duplicate content.
      if (g.items.length < STORE_CAT_MIN || g.items.length === st.items.length) continue;
      storeCats.push({ store: st, cat: g.cat, items: [...g.items].sort((a, b) => percentOf(b) - percentOf(a)), path: `${storeAddress(st.slug)}${g.cat.slug}/` });
    }
  }
  for (const sc of storeCats) for (const c of sc.items.slice(0, PAGE_TOP)) shownById.set(c.id, c);
  const storeCatPath = new Map(storeCats.map((sc) => [`${sc.store.slug}|${sc.cat.slug}`, sc.path]));

  seasonLinks = seasonal.map((ev) => {
    const n = eventItems.get(ev.tag).length;
    return { path: `/endirimler/${ev.slug}/`, name: `${ev.name} ${eventYear(ev, now)} endirimləri${n ? ` — ${n} aksiya` : ""}` };
  });
  popularLinks = [
    ...seasonal.map((ev) => ({ path: `/endirimler/${ev.slug}/`, name: `${ev.name} endirimləri` })),
    ...(jurnalStores.size ? [{ path: JURNAL_HUB, name: "Market kataloqları və endirim jurnalları" }] : []),
    // Every page links each market's jurnal (2026-12-05): they rank 6–9 and a
    // site-wide internal link is the strongest on-site push we can give them.
    ...[...jurnalNames].map(([slug, name]) => ({ path: jurnalPath(slug), name: `${name} endirim jurnalı` })),
    ...[...stores].sort((a, b) => b.items.length - a.items.length).slice(0, 8).map((s) => ({ path: storePath(s.slug), name: `${s.name} endirimləri` })),
    ...categories.slice(0, 5).map((c) => ({ path: `/endirimler/${c.slug}/`, name: `${c.name} endirimləri` })),
  ];

  const shown = FULL_CATALOG ? campaigns : [...shownById.values()];
  const variants = mainVariants(shown);
  const titles = dealTitles(shown.filter((c) => !variants.has(c.id)));
  pageIds = FULL_CATALOG ? null : new Set(shownById.keys());
  const inApp = (total, listed) =>
    total > listed
      ? `      <p class="lead"><b>Qalan ${total - listed} endirim Dropy.az tətbiqində.</b> Yeni endirim çıxanda tətbiq bildiriş göndərir.</p>\n`
      : "";

  // Hub
  {
    const path = "/endirimler/";
    const top = hubDeals;
    const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Kampaniyalar", path }]);
    pages[path] =
      head({
        title: `Endirim kampaniyaları və aksiyalar, ${monthYear(now).toLocaleLowerCase("az")} | Dropy.az`,
        description: `${stores.length} mağazanın endirim kampaniyaları və aksiyaları bir yerdə, ${campaigns.length} aktiv təklif: elektronika, geyim, market, kosmetika, ev və daha çoxu. Hər gün yenilənir.`,
        path,
        extra: `    ${crumbs.ld}\n    ${itemListLd("Bu günün endirimləri", top)}\n`,
      }) +
      crumbs.html +
      `      <h1>Endirim kampaniyaları və aksiyalar</h1>
      <p class="lead">${stores.length} mağazanın öz saytından toplanmış <b>${campaigns.length}</b> aktiv endirim. Hər endirim mağazanın öz səhifəsinə aparır, hər gün yenilənir.</p>
` +
      (seasonal.length
        ? chips(seasonal.map((ev) => ({ path: `/endirimler/${ev.slug}/`, name: `${ev.name} endirimləri`, count: eventItems.get(ev.tag).length || "yeni" })))
        : "") +
      chips(catLinks) +
      appBanner() +
      `      <h2>${FULL_CATALOG ? "Ən çox endirim olanlar" : "Seçilmiş endirimlər — hamısı Dropy.az tətbiqində"}</h2>\n` +
      grid(top) +
      `      <h2>Mağazalar üzrə endirimlər</h2>\n` +
      chips(stores.map((s) => ({ path: storePath(s.slug), name: s.name, count: s.items.length }))) +
      foot(updated);
  }

  // Categories
  for (const cat of categories) {
    const path = `/endirimler/${cat.slug}/`;
    const all = spreadByStore(cat.items);
    const items = all.slice(0, FULL_CATALOG ? LIST_CAP : PAGE_TOP);
    const catStores = [...new Map(all.map((c) => [c.stores.slug, c.stores])).values()];
    const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: cat.name, path }]);
    const storeNames = catStores.slice(0, 6).map((s) => s.name).join(", ");
    // The Market page also shows the catalogs, so its count says both (issue 15).
    const inCatalogs = cat.slug === MARKET_CAT ? [...jurnalStores.values()].reduce((a, b) => a + b, 0) : 0;
    const many = inCatalogs ? `${all.length + inCatalogs} məhsul` : `${all.length} aktiv`;
    const catBest = Math.max(all.reduce((m, c) => Math.max(m, percentOf(c)), 0), inCatalogs ? catalogPercent(jurnalTop[0] ?? {}) : 0);
    pages[path] =
      head({
        title: `${cat.name} endirimləri (${month}) — ${many}${catBest ? `, ${catBest}%-dək` : ""} | Dropy.az`,
        description: `${cat.name} üzrə ${inCatalogs ? `${all.length + inCatalogs} endirimli məhsul` : `${all.length} aktiv endirim`}: ${storeNames}${catStores.length > 6 ? " və digərləri" : ""}. Real qiymətlər, mağazanın öz saytından.`,
        path,
        extra: `    ${crumbs.ld}\n    ${itemListLd(`${cat.name} endirimləri`, items)}\n`,
      }) +
      crumbs.html +
      `      <h1>${esc(cat.name)} endirimləri</h1>
      <p class="lead">${catStores.length} mağazada <b>${all.length}</b> aktiv ${esc(cat.name.toLocaleLowerCase("az"))} endirimi və kampaniyası${inCatalogs ? `, market kataloqlarında isə <b>${inCatalogs}</b> endirimli məhsul` : ""}.</p>
` +
      chips(catStores.map((s) => ({ path: storePath(s.slug), name: s.name, count: byStore.get(s.slug).items.filter((c) => c.categories.slug === cat.slug).length }))) +
      appBanner() +
      grid(items) +
      inApp(all.length, items.length) +
      (cat.slug === MARKET_CAT ? marketCatalogSection(jurnalTop, jurnalStores, jurnalNames) : "") +
      `      <h2>Digər kateqoriyalar</h2>\n` +
      chips(catLinks.filter((l) => l.path !== path)) +
      foot(updated);
  }

  // Stores
  for (const st of stores) {
    const path = storeAddress(st.slug);
    if (marketStores.has(st.slug)) {
      pages[path] = redirectPage(storePath(st.slug));
      continue;
    }
    const items = seenFirst([...st.items].sort((a, b) => percentOf(b) - percentOf(a)));
    const cats = [...new Map(items.map((c) => [c.categories.slug, c.categories])).values()];
    const best = items.reduce((m, c) => Math.max(m, percentOf(c)), 0);
    const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Mağazalar", path: "/magazalar/" }, { name: st.name, path }]);
    pages[path] =
      head({
        title: storeTitle(st.name, items.length, best, month),
        description: storeDescription(st.name, items, month),
        path,
        extra: `    ${crumbs.ld}\n    ${itemListLd(`${st.name} endirimləri`, items)}\n`,
      }) +
      crumbs.html +
      `      <h1>${esc(st.name)} endirimləri və kataloqu</h1>
      <p class="lead"><b>${items.length}</b> aktiv endirim və kampaniya${best ? `, ${best}%-dək` : ""}.</p>
` +
      storeIntro(st.name, items) +
      chips(cats.map((c) => {
        const own = items.filter((o) => o.categories.slug === c.slug).length;
        const sub = storeCatPath.get(`${st.slug}|${c.slug}`);
        return sub
          ? { path: sub, name: `${st.name} ${(c.name_az ?? c.slug).toLocaleLowerCase("az")}`, count: own }
          : { path: `/endirimler/${c.slug}/`, name: c.name_az ?? c.slug, count: byCategory.get(c.slug).items.length };
      })) +
      appBanner() +
      `      <h2>Ən böyük ${esc(st.name)} endirimləri</h2>\n` +
      grid(items.slice(0, FULL_CATALOG ? LIST_CAP : PAGE_TOP), { showStore: false }) +
      inApp(items.length, Math.min(items.length, FULL_CATALOG ? LIST_CAP : PAGE_TOP)) +
      foot(updated);
  }

  // Store × category
  for (const sc of storeCats) {
    pages[sc.path] = storeCatPage(sc, month, updated, inApp);
  }

  // Store index
  {
    const path = "/magazalar/";
    const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Mağazalar", path }]);
    pages[path] =
      head({
        title: `Endirim olan mağazalar — ${stores.length} mağaza | Dropy.az`,
        description: `Hazırda endirimi olan ${stores.length} mağaza: hər birinin aktiv endirim və kampaniyaları bir səhifədə.`,
        path,
        extra: `    ${crumbs.ld}\n`,
      }) +
      crumbs.html +
      `      <h1>Endirim olan mağazalar</h1>
      <p class="lead">Hazırda <b>${stores.length}</b> mağazada aktiv endirim var.</p>
` +
      chips(stores.map((s) => ({ path: storePath(s.slug), name: s.name, count: s.items.length }))) +
      appBanner() +
      foot(updated);
  }

  // Shopping events
  for (const ev of EVENTS) {
    pages[`/endirimler/${ev.slug}/`] = eventPage(ev, eventItems.get(ev.tag), hubDeals, updated, now);
  }

  // Campaigns
  const similarTo = related(shown);
  for (const c of shown) pages[campaignPath(c)] = campaignPage(c, similarTo(c), updated, { main: variants.get(c.id), title: titles.get(c.id) });

  return { pages, categories, stores, storeCats, campaigns: shown, variants, updated };
}

export function storeCatPage({ store, cat, items, path }, month, updated, inApp) {
  const catName = cat.name_az ?? cat.slug;
  const lower = catName.toLocaleLowerCase("az");
  const best = items.reduce((m, c) => Math.max(m, percentOf(c)), 0);
  const listed = items.slice(0, FULL_CATALOG ? LIST_CAP : PAGE_TOP);
  const crumbs = breadcrumbs([
    { name: "Endirimlər", path: "/" },
    { name: "Mağazalar", path: "/magazalar/" },
    { name: store.name, path: storePath(store.slug) },
    { name: catName, path },
  ]);
  return (
    head({
      title: `${store.name} ${lower} endirimləri (${month}) — ${items.length} aktiv${best ? `, ${best}%-dək` : ""} | Dropy.az`,
      description: `${store.name} — ${lower} üzrə ${items.length} aktiv endirim${best ? `, ${best}%-dək` : ""}: ${items.slice(0, 3).map((c) => c.title).join(", ")}. Siyahı hər gün yenilənir.`,
      path,
      extra: `    ${crumbs.ld}\n    ${itemListLd(`${store.name} ${lower} endirimləri`, items)}\n`,
    }) +
    crumbs.html +
    `      <h1>${esc(store.name)} ${esc(lower)} endirimləri</h1>
      <p class="lead"><b>${items.length}</b> aktiv ${esc(lower)} endirimi${best ? `, ${best}%-dək` : ""}.</p>
      <p class="intro">Bu səhifədə ${esc(store.name)} mağazasının ${esc(lower)} kateqoriyasındakı bu həftəki endirim və aksiyaları toplanıb. Siyahı hər gün mağazanın öz saytından yenilənir, bitmiş aksiyalar avtomatik çıxarılır.</p>
` +
    appBanner() +
    grid(listed, { showStore: false }) +
    inApp(items.length, listed.length) +
    `      <p><a href="${esc(storePath(store.slug))}">Bütün ${esc(store.name)} endirimləri →</a> · <a href="/endirimler/${esc(cat.slug)}/">Bütün ${esc(lower)} endirimləri →</a></p>
` +
    foot(updated)
  );
}

const AZ_WEEKDAYS = ["bazar", "bazar ertəsi", "çərşənbə axşamı", "çərşənbə", "cümə axşamı", "cümə", "şənbə"];

// Event page, reworked 2026-11-21 for Black Friday searches: the title leads
// with "<Event> <year>", the page answers "nə vaxtdır?" in plain text, names
// the stores that announced a campaign, and is never thin before stores
// announce (the week's biggest discounts fill it up to EVENT_MIN_CARDS).
export const EVENT_MIN_CARDS = 12;

export function eventPage(ev, all, fallback, updated, now = new Date()) {
  const path = `/endirimler/${ev.slug}/`;
  const year = eventYear(ev, now);
  const items = all.slice(0, FULL_CATALOG ? LIST_CAP : SHOWCASE_LIMIT);
  const eventStores = [...new Map(all.map((c) => [c.stores.slug, c.stores])).values()];
  const day = eventDay(ev, now);
  const dayText = azDate(day.toISOString()).replace(/ \d{4}$/, "");
  const weekday = AZ_WEEKDAYS[day.getUTCDay()];
  const follow = ev.followUp ? new Date(day.getTime() + ev.followUp.days * 24 * 3600_000) : null;
  const after = eventPhase(ev, now) === "after";
  const alt = ev.alt ? ` (${ev.alt})` : "";
  const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Kampaniyalar", path: "/endirimler/" }, { name: `${ev.name} endirimləri`, path }]);
  const lead = all.length
    ? `      <p class="lead">${eventStores.length} mağazada <b>${all.length}</b> ${esc(ev.name)} endirimi və kampaniyası. Siyahı hər gün yenilənir.</p>
`
    : after
      ? `      <p class="lead">Bu ilin ${esc(ev.name)} kampaniyaları bitib. Aşağıda bu günün aktiv endirimləri var; növbəti böyük endirimlərdən xəbər tutmaq üçün Dropy.az tətbiqini yükləyin.</p>
`
      : `      <p class="lead">${esc(ev.name)} (${esc(dayText)}) kampaniyaları mağazalar elan etdikcə bu səhifəyə əlavə olunur. Sevdiyiniz mağazaları Dropy.az tətbiqində izləyin — yeni endirim çıxanda bildiriş alacaqsınız.</p>
`;
  const when = ev.when
    ? `      <h2>${esc(ev.name)} endirimləri nə vaxt başlayır?</h2>
      <p class="intro">${esc(ev.when(year))}</p>
`
    : `      <h2>${esc(ev.name)} ${year} nə vaxtdır?</h2>
      <p class="intro">${esc(ev.name)}${esc(alt)} ${year} — <b>${esc(dayText)}, ${esc(weekday)}</b>.` +
    (follow ? ` Endirimlər çox vaxt bütün həftə davam edir və ${esc(azDate(follow.toISOString()).replace(/ \d{4}$/, ""))} — ${esc(ev.followUp.name)} günü bitir.` : "") +
    ` Bəzi mağazalar aksiyanı bir neçə gün əvvəl başladır, ona görə bu səhifə hər gün yenilənir.</p>
`;
  const storesBlock =
    `      <h2>Hansı mağazalarda ${esc(ev.name)} endirimi var?</h2>
` +
    (eventStores.length
      ? `      <p class="intro">${eventStores.length} mağaza ${esc(ev.name)} kampaniyası elan edib. Mağazanın adına basın — onun bütün endirimlərini görəcəksiniz.</p>
` + chips(eventStores.map((s) => ({ path: storePath(s.slug), name: s.name, count: all.filter((c) => c.stores.slug === s.slug).length })))
      : `      <p class="intro">Hələ heç bir mağaza ${esc(ev.name)} kampaniyası elan etməyib. Elan olunan kimi burada görünəcək.</p>
`);
  // Fill a short list with the week's biggest discounts so the page is never thin.
  const shownIds = new Set(items.map((c) => c.id));
  const extra = [...fallback].filter((c) => !shownIds.has(c.id)).sort((a, b) => percentOf(b) - percentOf(a)).slice(0, Math.max(0, EVENT_MIN_CARDS - items.length));
  const listed = [...items, ...extra];
  return (
    head({
      title: ev.knownDate && all.length ? `${ev.name} endirimləri ${year} — ${eventStores.length} mağaza, ${all.length} təklif | Dropy.az` : `${ev.name} ${year} — endirimlər və tarix | Dropy.az`,
      description: all.length
        ? `${ev.name}${alt} ${year} — ${dayText}. ${eventStores.length} mağazanın ${all.length} endirimi bir yerdə: ${eventStores.slice(0, 5).map((s) => s.name).join(", ")}${eventStores.length > 5 ? " və digərləri" : ""}. Hər gün yenilənir.`
        : `${ev.name}${alt} ${year} — ${dayText}. Endirimlər, kampaniyalar və aksiyalar bir yerdə: mağazalar elan etdikcə bu səhifəyə əlavə olunur, hər gün yenilənir.`,
      path,
      extra: `    ${crumbs.ld}
    ${jsonLd({ "@context": "https://schema.org", "@type": "WebPage", name: `${ev.name} endirimləri ${year}`, url: `${SITE}${path}`, dateModified: updated, inLanguage: "az" })}
${listed.length ? `    ${itemListLd(`${ev.name} endirimləri`, listed)}
` : ""}`,
    }) +
    crumbs.html +
    `      <h1>${esc(ev.name)} endirimləri ${year}${esc(alt)}</h1>
` +
    lead +
    `      <p class="intro">${esc(ev.about)} Dropy.az mağazaların öz saytlarındakı ${esc(ev.name)} kampaniyalarını bir səhifəyə toplayır, ayrı-ayrı saytları gəzməyə ehtiyac qalmır.</p>
` +
    appBanner() +
    (items.length
      ? `      <h2>${esc(ev.name)} ${year} endirimləri</h2>
` + grid(items) + (all.length > items.length ? `      <p class="lead"><b>Qalan ${all.length - items.length} ${esc(ev.name)} endirimi Dropy.az tətbiqində.</b></p>
` : "")
      : "") +
    (extra.length
      ? `      <h2>${items.length ? `${esc(ev.name)} həftəsinin digər böyük endirimləri` : "Bu günün seçilmiş endirimləri"}</h2>
` + grid(extra)
      : "") +
    when +
    storesBlock +
    `      <p><a href="/">Bu günün bütün endirimləri →</a> · <a href="/magazalar/">Bütün mağazalar →</a></p>
` +
    foot(updated)
  );
}

// Search Console 2026-11-15: store pages sit around position 7–9 with almost
// no clicks ("era electronics" 196 impressions, 0 clicks). The old title put
// the numbers after the month, past where Google cuts it (~60 chars), and the
// description was generic. Now the discount and count come first and the
// description names real deals with their discount.
export function storeTitle(name, count, best, month) {
  return `${name} endirimləri${best ? ` ${best}%-dək` : ""} — ${count} aksiya (${month}) | Dropy.az`;
}

export function storeDescription(name, items, month) {
  const short = (t) => (t.length > 40 ? `${t.slice(0, 40).replace(/\s+\S*$/, "")}…` : t);
  // Only a real "-43%" / "-30 ₼" reads as a reason to click; store labels like "Yeni endirim" don't.
  const top = items.slice(0, 2).map((c) => (badge(c).startsWith("-") ? `${short(c.title)} ${badge(c)}` : short(c.title)));
  const rest = items.length - top.length;
  return `${name} endirimləri, ${month}: ${top.join(", ")}${rest > 0 ? ` və daha ${rest} aksiya` : ""}. Endirim jurnalı və kataloq hər gün yenilənir.`;
}

// A few lines of real text: store pages are what people find on Google
// ("rahat market endirim jurnalı", "era electronics"), and a page that is only
// a grid of cards reads as thin (Search Console, 2026-10-31).
export function storeIntro(name, items) {
  const cats = new Map();
  for (const c of items) cats.set(c.categories.name_az ?? c.categories.slug, (cats.get(c.categories.name_az ?? c.categories.slug) ?? 0) + 1);
  const shelves = [...cats].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([cat, n]) => `${esc(cat)} (${n})`).join(", ");
  const percents = items.map(percentOf).filter(Boolean);
  const prices = items.map((c) => pricesOf(c)?.newPrice).filter(Boolean).sort((a, b) => a - b);
  const facts = [
    percents.length > 1 ? `orta endirim ${Math.round(percents.reduce((a, b) => a + b, 0) / percents.length)}%` : "",
    prices.length > 1 && prices[0] < prices.at(-1) ? `ən aşağı qiymət ${manat(prices[0])}, ən yüksək ${manat(prices.at(-1))}` : "",
  ].filter(Boolean).join(", ");
  const checked = items.map((c) => c.last_verified_at).filter(Boolean).sort().at(-1);
  return `      <p class="intro">${esc(name)} mağazasının endirimləri bölmələr üzrə: ${shelves}.${facts ? ` ${facts[0].toLocaleUpperCase("az")}${facts.slice(1)}.` : ""}${checked ? ` Qiymətlər son dəfə ${checkedOn(checked)} yoxlanılıb.` : ""} Bitmiş aksiyalar siyahıdan çıxarılır. Yeni endirim çıxanda bildiriş almaq üçün Dropy.az tətbiqində mağazanı izləyin.</p>
`;
}

function emptyStorePage(slug, name, updated) {
  const path = storeAddress(slug);
  const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Mağazalar", path: "/magazalar/" }, { name, path }]);
  return (
    head({
      title: `${name} endirimləri, aksiyaları və kataloqu | Dropy.az`,
      description: `${name} mağazasının hazırda aktiv endirimi yoxdur. Yeni endirim çıxanda Dropy.az tətbiqi bildiriş göndərir.`,
      path,
      // No deals = a thin page: kept for visitors, but out of the index and the sitemap (SEO audit 2026-11-29).
      extra: `    <meta name="robots" content="noindex, follow" />\n    ${crumbs.ld}\n`,
    }) +
    crumbs.html +
    `      <h1>${esc(name)} endirimləri və kataloqu</h1>
      <p class="lead">Hazırda ${esc(name)} mağazasının aktiv endirimi yoxdur. Mağazanı tətbiqdə izləyin — yeni endirim çıxanda bildiriş alacaqsınız.</p>
` +
    appBanner() +
    `      <p><a href="/">Bu günün bütün endirimlərinə baxın →</a></p>\n` +
    foot(updated)
  );
}

/** A store without live deals that people still look for: its last deals, marked as ended, stay in the index. */
export function pastStorePage(slug, name, past, now = new Date()) {
  const path = storeAddress(slug);
  const end = pastEnd(past, now);
  // A store we can no longer read may have deals: then only what we know is said.
  const ended = end ? `${azInMonth(end)} bitib` : `bizdə ${azInMonth(past.seen)} görünüb`;
  const best = past.items.reduce((m, c) => Math.max(m, percentOf(c)), 0);
  const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Mağazalar", path: "/magazalar/" }, { name, path }]);
  return (
    head({
      title: `${name} endirimləri və kataloqu | Dropy.az`,
      description: `${name} mağazasının son endirimləri ${ended}${best ? `, ${best}%-dək idi` : ""}. Son aksiyanın məhsullarına və qiymətlərinə baxın, yenisi çıxanda bildiriş alın.`,
      path,
      extra: `    ${crumbs.ld}\n`,
    }) +
    crumbs.html +
    `      <h1>${esc(name)} endirimləri və kataloqu</h1>
      <p class="lead"><b>Hazırda Dropy.az-da ${esc(name)} endirimi yoxdur, son endirimlər ${ended}.</b></p>
      <p class="intro">Yeni endirim çıxan kimi bu səhifədə görünəcək. Aşağıda son aksiyanın məhsulları və həmin günlərin qiymətləri var, indiki qiymət fərqli ola bilər. Yeni endirimdən xəbər tutmaq üçün Dropy.az tətbiqində mağazanı izləyin.</p>
` +
    appBanner() +
    `      <h2>Son bitmiş ${esc(name)} endirimləri</h2>
      <div class="grid">\n${past.items.map((it) => itemCard(it, null)).join("")}      </div>
      <p><a href="/magazalar/">Hazırda endirimi olan mağazalar →</a> · <a href="/">Bu günün bütün endirimləri →</a></p>
` +
    foot(now.toISOString())
  );
}

// ---------- campaign pages ----------

function cleanDescription(text, title) {
  const t = String(text ?? "").replace(/#\S+/g, "").replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (!t || t === title) return "";
  return t.length > 700 ? `${t.slice(0, 700).replace(/\s+\S*$/, "")}…` : t;
}

// A deal page with no price pair and almost no text is what Google files under
// "crawled, not indexed" and counts against the site (Search Console,
// 2026-10-31: 171 such pages). Those stay reachable for visitors but carry
// noindex and stay out of the sitemap.
export function isThinCampaign(c) {
  if (pricesOf(c)) return false;
  return cleanDescription(c.description, c.title).length < 80;
}

/**
 * One plain sentence that answers the search on its own ("X harada endirimdədir,
 * neçəyə?"): Google's AI Overview and chat assistants quote lines like this.
 */
export function answerLine(c, prices, b, realEnd) {
  const store = esc(c.stores.name);
  const what = esc(c.title);
  const price = prices ? `${manat(prices.oldPrice)} əvəzinə <b>${manat(prices.newPrice)}</b> qiymətə satılır (${esc(b.replace(/^-/, ""))} endirim)` : `${b === "Endirim" ? "" : `${esc(b.replace(/^-/, ""))} `}endirimlə satılır`;
  const until = realEnd ? ` Endirim ${esc(azDate(c.end_date))} tarixinədək keçərlidir.` : "";
  return `${what} hazırda ${store} mağazasında ${price}.${until} Məlumat mağazanın öz saytından götürülüb və Dropy.az-da hər gün yenilənir.`;
}

const PHOTOS_MAX = 6;

/** `main` = the page of the same product in another colour or size, when this one is a variant (facts.mjs). */
export function campaignPage(c, similar, updated, { main = c, title = dealTitle(c) } = {}) {
  const path = campaignPath(c);
  const store = c.stores;
  const cat = c.categories;
  const b = badge(c);
  const cover = isHttpUrl(c.image_url) ? c.image_url : isHttpUrl(store.logo_url) ? store.logo_url : `${SITE}/assets/icon.png`;
  // The gallery starts with the cover again, only larger.
  const gallery = [...new Set((c.image_urls ?? []).filter(isHttpUrl))].slice(0, PHOTOS_MAX);
  const photos = gallery.length ? gallery : [cover];
  const img = thumb(photos[0], 1080, "jpg");
  const realEnd = c.end_date && !c.end_date_estimated;
  const prices = pricesOf(c);
  // Most notes only repeat the name and the price.
  const note = cleanDescription(c.description, c.title);
  const desc = note.includes(c.title) && note.length < c.title.length + 90 ? "" : note;
  const specs = specRows(c.details);
  const brand = brandOf(c.details);
  const checked = c.unseen ? "" : checkedOn(c.last_verified_at);
  const crumbs = breadcrumbs([
    { name: "Endirimlər", path: "/" },
    { name: cat.name_az ?? cat.slug, path: `/endirimler/${cat.slug}/` },
    { name: c.title.length > 50 ? `${c.title.slice(0, 50)}…` : c.title, path },
  ]);
  // Only what we know: the store's name is not a brand, and nobody checks the stock.
  const productLd = prices
    ? jsonLd({
        "@context": "https://schema.org",
        "@type": "Product",
        name: c.title,
        image: photos.length > 1 ? photos.map((u) => thumb(u, 1080, "jpg")) : img,
        ...(brand ? { brand: { "@type": "Brand", name: brand } } : {}),
        ...(specs.length ? { additionalProperty: specs.map(([name, value]) => ({ "@type": "PropertyValue", name, value })) } : {}),
        offers: {
          "@type": "Offer",
          price: prices.newPrice.toFixed(2),
          priceCurrency: "AZN",
          url: isHttpUrl(c.source_url) ? c.source_url : `${SITE}${path}`,
          seller: { "@type": "Organization", name: store.name },
          ...((c.start_date ?? c.created_at) ? { validFrom: String(c.start_date ?? c.created_at).slice(0, 10) } : {}),
          ...(realEnd ? { priceValidUntil: c.end_date.slice(0, 10) } : {}),
        },
      })
    : "";
  // The snippet: price first, then as many of the store's facts as fit.
  const lead = `${c.title}${prices ? ` ${manat(prices.oldPrice)} əvəzinə ${manat(prices.newPrice)} (${b})` : ` — ${b}`}, ${store.name}.`;
  const last = `${realEnd ? ` Son tarix: ${azDate(c.end_date)}.` : ""}${checked ? ` Yoxlanılıb: ${azDay(c.last_verified_at)}.` : ""}`;
  let told = "";
  for (const [name, value] of specs) {
    if (value === brand || /kod/i.test(name)) continue;
    const more = `${told ? `${told}, ` : " "}${name}: ${value}`;
    if (lead.length + more.length + 1 + last.length > 160) break;
    told = more;
  }
  return (
    head({
      title,
      description: `${lead}${told ? `${told}.` : ""}${last}`,
      path,
      canonical: campaignPath(main),
      dealId: c.id,
      image: img,
      extra: `${isThinCampaign(c) ? `    <meta name="robots" content="noindex, follow" />
` : ""}    ${crumbs.ld}
${productLd ? `    ${productLd}
` : ""}`,
    }) +
    crumbs.html +
    `      <article class="deal">
        <div class="deal-photos">
          <div class="deal-img"><img src="${esc(img)}" alt="${esc(c.title)}" referrerpolicy="no-referrer" /><span class="badge">${esc(b)}</span></div>
${photos.length > 1 ? `          <div class="photos">${photos.map((u, i) => `<a class="photo" href="${esc(thumb(u, 1080, "jpg"))}"><img src="${esc(thumb(u, 160))}" alt="${esc(c.title)}, şəkil ${i + 1}" width="72" height="72" loading="lazy" referrerpolicy="no-referrer" /></a>`).join("")}</div>
` : ""}        </div>
        <div class="deal-body">
          <a class="store" href="${esc(storePath(store.slug))}">${esc(store.name)}</a>
          <h1>${esc(c.title)}</h1>
          ${prices ? `<p class="price">${priceHtml(prices)}</p>` : ""}
          <p class="intro">${answerLine(c, prices, b, realEnd)}</p>
          <p class="meta">${realEnd ? `Son tarix: <b>${esc(azDate(c.end_date))}</b> · ` : ""}${checked ? `Qiymət ${checked} yoxlanılıb · ` : ""}Kateqoriya: <a href="/endirimler/${esc(cat.slug)}/">${esc(cat.name_az ?? cat.slug)}</a></p>
          ${isHttpUrl(c.source_url) ? `<a class="btn" href="${esc(c.source_url)}" rel="nofollow noopener" target="_blank">${esc(store.name)} saytında baxın →</a>` : ""}
          ${desc ? `<div class="desc">${esc(desc)}</div>` : ""}
        </div>
      </article>
${specs.length ? `      <section class="specs">
        <h2>Xüsusiyyətləri</h2>
        <table>${specs.map(([name, value]) => `<tr><th scope="row">${esc(name)}</th><td>${esc(value)}</td></tr>`).join("")}</table>
      </section>
` : ""}` +
    (photos.length > 1 ? `      <script>document.querySelector(".photos").addEventListener("click",function(e){var a=e.target.closest("a");if(!a)return;e.preventDefault();document.querySelector(".deal-img img").src=a.href})</script>\n` : "") +
    appBanner() +
    (similar.length ? `      <h2>Oxşar endirimlər</h2>
${grid(similar)}` : "") +
    `      <p><a href="/endirimler/${esc(cat.slug)}/">Bütün ${esc((cat.name_az ?? cat.slug).toLocaleLowerCase("az"))} endirimləri →</a></p>
` +
    foot(updated)
  );
}

// `inApp`: the deal is still running but left the web showcase (FULL_CATALOG
// off), so the page says where to find it instead of "bitib". Either way the
// URL keeps answering (noindex, follow) for ENDED_KEEP_DAYS instead of turning
// into a 404 for a page Google already indexed (2026-10-31: the showcase switch
// on 10-29 had dropped ~1,700 such pages).
// ---------- shared-deal link pages (/a/k/<id>/) ----------

// The app shares a deal as dropy.az/a/k/<id>/ (2026-11-12). With Dropy.az
// installed, App Links / Universal Links (/a and /a/* — app.json,
// .well-known) open the deal in the app. Without it, this small page gives
// WhatsApp/Telegram a preview with the deal's own photo, discount and store,
// then sends the phone to its store; a computer sees the deal and the links.
export function shareLinkPath(c) {
  return `/a/k/${c.id}/`;
}

export function shareStubPage(c, webPath) {
  const store = c.stores;
  const b = badge(c);
  const img = thumb(isHttpUrl(c.image_url) ? c.image_url : isHttpUrl(store.logo_url) ? store.logo_url : `${SITE}/assets/icon.png`, 1080, "jpg");
  const title = `${b} · ${c.title}`;
  const desc = `${store.name} — Dropy.az tətbiqində baxın`;
  const path = shareLinkPath(c);
  return `<!DOCTYPE html>
<html lang="az">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex" />
    <title>${esc(title)}</title>
    <meta property="og:title" content="${esc(title)}" />
    <meta property="og:description" content="${esc(desc)}" />
    <meta property="og:url" content="${SITE}${path}" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content="${esc(img)}" />
    <meta name="twitter:card" content="summary_large_image" />
    <link rel="icon" href="/assets/icon.png" />
    <link rel="stylesheet" href="/assets/seo.css" />
    <script src="/assets/go.js"></script>
    <script>dropyGo("deal");</script>
  </head>
  <body>
    <main class="wrap">
      <p class="lead">${esc(store.name)} · ${esc(b)}</p>
      <h1>${esc(c.title)}</h1>
      <p><img src="${esc(img)}" alt="${esc(c.title)}" style="max-width:100%;max-height:360px" referrerpolicy="no-referrer" /></p>
      <p>
        <a class="btn" id="play" href="${PLAY_URL}">Google Play-dən yükləyin</a>
        <a class="btn" href="${APP_STORE_URL}">App Store-dan yükləyin</a>
      </p>
      <p><a href="${webPath ?? "/"}">${webPath ? "Endirimə saytda baxın →" : "Bu günün endirimlərinə baxın →"}</a></p>
    </main>
  </body>
</html>
`;
}

/** A page that only forwards to `target`; Google treats an instant meta refresh as a permanent redirect. */
export function redirectPage(target) {
  const url = `${SITE}${target}`;
  return `<!DOCTYPE html>
<html lang="az">
  <head>
    <meta charset="UTF-8" />
    <meta http-equiv="refresh" content="0; url=${esc(target)}" />
    <link rel="canonical" href="${esc(url)}" />
    <title>Dropy.az</title>
    <script>location.replace(${JSON.stringify(target)});</script>
  </head>
  <body><a href="${esc(target)}">${esc(url)}</a></body>
</html>
`;
}

export function endedCampaignPage(entry, similar, updated, { inApp = false } = {}) {
  const crumbs = breadcrumbs([
    { name: "Endirimlər", path: "/" },
    { name: entry.title.length > 50 ? `${entry.title.slice(0, 50)}…` : entry.title, path: entry.path },
  ]);
  return (
    head({
      title: inApp ? `${entry.title} | ${entry.storeName} | Dropy.az` : `${entry.title} — endirim bitib | ${entry.storeName} | Dropy.az`,
      description: inApp
        ? `${entry.storeName} mağazasının bu endirimi Dropy.az tətbiqində. ${entry.catName ?? ""} üzrə digər endirimlərə də baxın.`
        : `${entry.storeName} mağazasının bu endirimi artıq bitib. ${entry.catName ?? ""} üzrə aktiv endirimlərə Dropy.az-da baxın.`,
      path: entry.path,
      extra: `    <meta name="robots" content="noindex, follow" />
    ${crumbs.ld}
`,
    }) +
    crumbs.html +
    `      <h1>${esc(entry.title)}</h1>
      <p class="lead">${inApp ? "Bu endirimə Dropy.az tətbiqində baxın." : "Bu endirim artıq bitib."} <a href="${esc(storePath(entry.storeSlug))}">Digər ${esc(entry.storeName)} endirimlərinə</a> və aşağıdakı oxşar təkliflərə baxın.</p>
` +
    appBanner() +
    (similar.length ? `      <h2>Oxşar aktiv endirimlər</h2>
${grid(similar)}` : "") +
    foot(updated)
  );
}

// ---------- landing page block ----------

const START = "<!-- seo:start -->";
const END = "<!-- seo:end -->";

export function landingBlock(categories, stores, _total, jurnal = []) {
  const links = categories.map((c) => `<a href="/endirimler/${c.slug}/">${esc(c.name)} endirimləri</a>`).join("");
  const ld = jsonLd([
    {
      "@context": "https://schema.org",
      "@type": "MobileApplication",
      name: "Dropy.az",
      operatingSystem: "ANDROID, IOS",
      applicationCategory: "ShoppingApplication",
      installUrl: PLAY_URL,
      publisher: { "@id": `${SITE}/#organization` }, // described on the home page (seo/home.mjs)
      offers: { "@type": "Offer", price: "0", priceCurrency: "AZN" },
    },
  ]);
  return `${START}
      <section style="max-width:72rem;margin:0 auto;padding:2.5rem 1rem;font-family:'Manrope Variable',Manrope,-apple-system,Segoe UI,Roboto,Arial,sans-serif">
        <h2 style="font-family:'Fraunces Variable',Fraunces,Georgia,serif;font-size:1.6rem;margin:0 0 .4rem;color:#14213d">Kateqoriyalar üzrə endirimlər</h2>
        <p style="margin:0 0 .8rem;color:#5c6479;line-height:1.6">Dropy.az Azərbaycandakı mağazaların endirim, kampaniya və aksiyalarını bir yerdə toplayır: elektronika, məişət texnikası, geyim, market, kosmetika, uşaq məhsulları və daha çox. Endirimlər hər gün mağazaların öz saytlarından yenilənir, hamısı ödənişsiz Dropy.az tətbiqində.</p>
        <p style="margin:0 0 1rem;color:#5c6479"><a href="/" style="color:#c4451f;font-weight:700">Hamısına baxın →</a> · <a href="/magazalar/" style="color:#c4451f;font-weight:700">Mağazalar</a></p>
        <div style="display:flex;flex-wrap:wrap;gap:.5rem">${links.replace(/<a /g, '<a style="padding:.45rem .8rem;border:1px solid #e8dfd1;border-radius:999px;background:#fff;color:#14213d;text-decoration:none;font-size:.85rem" ')}</div>
${jurnal.length ? `        <h2 style="font-family:'Fraunces Variable',Fraunces,Georgia,serif;font-size:1.3rem;margin:1.6rem 0 .6rem;color:#14213d">Market kataloqları</h2>
        <p style="margin:0 0 .8rem;color:#5c6479;line-height:1.6">Marketlərin bu həftəki kataloqları və endirim jurnalları: məhsullar köhnə və yeni qiyməti ilə, vərəqləmədən. <a href="${JURNAL_HUB}" style="color:#c4451f;font-weight:700">Bütün kataloqlar →</a></p>
        <div style="display:flex;flex-wrap:wrap;gap:.5rem">${jurnal.map((m) => `<a href="${jurnalPath(m.store.slug)}" style="padding:.45rem .8rem;border:1px solid #e8dfd1;border-radius:999px;background:#fff;color:#14213d;text-decoration:none;font-size:.85rem">${esc(m.store.name)} kataloqu</a>`).join("")}</div>
` : ""}${popularLinks.length ? `        <h2 style="font-family:'Fraunces Variable',Fraunces,Georgia,serif;font-size:1.3rem;margin:1.6rem 0 .6rem;color:#14213d">Ən çox baxılan endirimlər</h2>
        <div style="display:flex;flex-wrap:wrap;gap:.5rem">${popularLinks.map((l) => `<a href="${l.path}" style="padding:.45rem .8rem;border:1px solid #f2643d;border-radius:999px;background:#fff;color:#14213d;text-decoration:none;font-size:.85rem">${esc(l.name)}</a>`).join("")}</div>` : ""}
        ${ld}
      </section>
      ${END}`;
}

export function injectLanding(html, block) {
  if (html.includes(START)) return html.replace(new RegExp(`${START}[\\s\\S]*?${END}`), block);
  return html.replace(/(\s*<footer\b)/, `\n      ${block}$1`);
}

// ---------- landing deals + stores blocks (redesigned landing, 2026-10-25) ----------

export const LANDING_DEALS = 8;
export const DEALS_START = "<!-- deals:start -->";
export const DEALS_END = "<!-- deals:end -->";
export const STORES_START = "<!-- stores:start -->";
export const STORES_END = "<!-- stores:end -->";

/** The landing's "Bu günün endirimləri": real photos only, one store at a time. */
export function landingDeals(campaigns) {
  return spreadByStore(campaigns.filter((c) => isHttpUrl(c.image_url))).slice(0, LANDING_DEALS);
}

export function dealsBlock(items) {
  return items
    .map((c) => {
      const href = esc(campaignPath(c));
      return `
          <a class="deal-card" href="${href}">
            <span class="deal-img"><img src="${esc(thumb(c.image_url))}" alt="${esc(c.title)}" loading="lazy" referrerpolicy="no-referrer" /><span class="deal-badge">${esc(badge(c))}</span></span>
            <span class="deal-store">${esc(c.stores?.name ?? "")}</span>
            <span class="deal-title">${esc(c.title)}</span>
          </a>`;
    })
    .join("");
}

function initials(name) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toLocaleUpperCase("az"))
    .join("");
}

/** Google favicon URLs default to 128 px; ask for 256 (the largest it serves) so logos stay sharp on retina. */
export function sharperLogo(url) {
  return String(url).replace(/(google\.com\/s2\/favicons\?[^#]*?[?&]sz=)\d+/, (_, head) => `${head}256`);
}

/** Same coral / teal / navy pick as web/src/logos.ts, so a store keeps its colour. */
export function monogramTone(name) {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return ["coral", "teal", "navy"][h % 3];
}

export function storesBlock(stores) {
  return stores
    .map((s) => {
      const logo = s.items.find((c) => isHttpUrl(c.stores?.logo_url))?.stores.logo_url;
      const mark = logo
        ? `<img src="${esc(thumb(sharperLogo(logo), 160))}" alt="" width="36" height="36" loading="lazy" referrerpolicy="no-referrer" />`
        : `<span class="store-initials tone-${monogramTone(s.name)}">${esc(initials(s.name))}</span>`;
      return `
          <a class="store-chip" href="${esc(storePath(s.slug))}">${mark}<span>${esc(s.name)}</span></a>`;
    })
    .join("");
}

export function injectBetween(html, start, end, inner) {
  const i = html.indexOf(start);
  const j = html.indexOf(end, i + start.length);
  if (i === -1 || j === -1) return html;
  return html.slice(0, i + start.length) + inner + html.slice(j);
}

/** Applies the cached seo/landing.json blocks (also used after each vite build). */
export function applyLanding(html, { seo, deals, stores }) {
  let out = injectLanding(html, seo ?? "");
  out = injectBetween(out, DEALS_START, DEALS_END, deals ?? "");
  out = injectBetween(out, STORES_START, STORES_END, stores ?? "");
  return out;
}

/** Entries are a path (lastmod = day) or { path, lastmod } (a deal's own date). */
export function urlsetXml(paths, day) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${paths
    .map((u) => (typeof u === "string" ? { path: u, lastmod: day } : u))
    .map((u) => `  <url><loc>${SITE}${u.path}</loc><lastmod>${u.lastmod}</lastmod><changefreq>daily</changefreq></url>`)
    .join("\n")}\n</urlset>\n`;
}

export function sitemapIndexXml(files, day, dates = {}) {
  return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${files
    .map((f) => `  <sitemap><loc>${SITE}/${f}</loc><lastmod>${dates[f] || day}</lastmod></sitemap>`)
    .join("\n")}\n</sitemapindex>\n`;
}

function emptyStoreCatPage(path, e, updated) {
  const lower = String(e.cat).toLocaleLowerCase("az");
  const storeUrl = storePath(e.storeSlug);
  const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Mağazalar", path: "/magazalar/" }, { name: e.store, path: storeUrl }, { name: e.cat, path }]);
  return (
    head({
      title: `${e.store} ${lower} endirimləri | Dropy.az`,
      description: `${e.store} — ${lower} üzrə hazırda az aktiv endirim var. Mağazanın bütün endirimlərinə Dropy.az-da baxın.`,
      path,
      extra: `    <meta name="robots" content="noindex, follow" />\n    ${crumbs.ld}\n`,
    }) +
    crumbs.html +
    `      <h1>${esc(e.store)} ${esc(lower)} endirimləri</h1>
      <p class="lead">Hazırda bu kateqoriyada az endirim var. <a href="${storeUrl}">Bütün ${esc(e.store)} endirimlərinə</a> və ya <a href="/endirimler/${esc(e.catSlug)}/">bütün ${esc(lower)} endirimlərinə</a> baxın.</p>
` +
    appBanner() +
    foot(updated)
  );
}

// ---------- /endirimler/market/ + catalogs (SEO plan 2026-12-16) ----------
// The feed holds a handful of market deals while the catalogs hold thousands
// of products: the Market category page shows the catalogs' biggest discounts
// too, each linking to its market's catalog page.

export const MARKET_CAT = "market";
export const MARKET_CATALOG_TOP = 50;

/** The biggest discounts across all market catalogs, spread over markets. */
export function catalogPercent(it) {
  const p = percentOf(it);
  if (p) return p;
  const now = Number(it.price);
  const old = Number(it.old_price);
  return now > 0 && old > now ? Math.round((1 - now / old) * 100) : 0;
}

export function topCatalogItems(live, n = MARKET_CATALOG_TOP) {
  const all = live.flatMap((m) => m.items.filter((it) => manat(it.price) && catalogPercent(it) > 0).map((it) => ({ ...it, _store: m.store })));
  all.sort((a, b) => catalogPercent(b) - catalogPercent(a));
  const perStore = new Map();
  const out = [];
  for (const it of all) {
    const k = it._store.slug;
    if ((perStore.get(k) ?? 0) >= Math.ceil(n / Math.max(1, live.length)) + 2) continue;
    perStore.set(k, (perStore.get(k) ?? 0) + 1);
    out.push(it);
    if (out.length >= n) break;
  }
  return out;
}

export function marketCatalogSection(items, jurnalStores, jurnalNames) {
  if (!items.length) return "";
  const chipsHtml = [...jurnalStores.entries()]
    .filter(([slug]) => jurnalNames.has(slug))
    .map(([slug, total]) => `<a href="${jurnalPath(slug)}">${esc(jurnalNames.get(slug))} kataloqu <b>${total}</b></a>`)
    .join("");
  return (
    `      <h2>Market kataloqlarından ən böyük endirimlər</h2>\n` +
    `      <p class="intro">Marketlərin bu həftəki kataloqlarındakı (endirim jurnallarındakı) ən böyük endirimlər. Hər məhsul öz marketinin kataloq səhifəsinə aparır.</p>\n` +
    `      <div class="grid">\n${items.map((it) => itemCard(it, it._store.logo_url, jurnalPath(it._store.slug))).join("")}      </div>\n` +
    (chipsHtml ? `      <h2>Market kataloqları</h2>\n      <div class="chips">${chipsHtml}</div>\n` : "")
  );
}

/** A deal page's lastmod: the day it started (or was added), never after today. */
export function dealLastmod(c, day) {
  const d = String(c.start_date ?? c.created_at ?? "").slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= day ? d : day;
}

// ---------- market catalog ("endirim jurnalı") pages ----------
//
// People search for a market's catalog far more than for "endirim" itself
// (Keyword Planner, Azerbaijan, 2026-11-28: "bazarstore/bravo endirim jurnalı",
// "al market endirim" 1K–10K a month each; "endirim" 100–1K), and Google's
// top results for "endirim" are catalog pages. Market catalog products are
// hidden from the public feed (RLS, migration 0087), so these pages read them
// through the anon market_overview / market_browse RPCs (migration 0091).
// The owner approved putting them on the site on 2026-11-28. Like every other
// page, a market page shows a taste (JURNAL_TOP products), the rest is in the app.

export const JURNAL_HUB = "/endirim-jurnali/";
// 24 → 60 (2026-12-05): the pages sit at 6–9 on Google; more real products as
// text match more "<market> <məhsul> qiyməti" searches.
// 60 → every product (2026-12-06): each name on the page is one more search it can match.
export const JURNAL_TOP = 1000;
const JURNAL_PAGE = 100; // market_browse returns at most 100 rows a call
const JURNAL_LD_MAX = 100;

/** The app's own share link for a store (dropy.az/a/?m=<slug>): opens it inside Dropy.az. */
export function appStoreLink(storeSlug) {
  return `/a/?m=${encodeURIComponent(storeSlug)}`;
}

export function jurnalPath(storeSlug) {
  return `${JURNAL_HUB}${urlSlug(storeSlug)}/`;
}

/** "2 dekabr" (Baku calendar, no year): the day a catalog ends. */
export function azDay(iso) {
  const d = new Date(new Date(iso).getTime() + 4 * 3600_000);
  return `${d.getUTCDate()} ${AZ_MONTHS[d.getUTCMonth()]}`;
}

const bakuDate = (iso) => new Date(Date.parse(iso) + 4 * 3600_000);

/** "dekabrda", "apreldə": the month a catalog ended in. */
function azInMonth(iso) {
  const day = azDay(iso);
  return `${day}${day.endsWith("aprel") ? "də" : "da"}`;
}

/** The first day in a leaflet's own words: "17-31 Dekabr", "19 Noyabr - 2 Dekabr"; null unless its last day is `end`. */
function startFromText(text, end) {
  const month = (word) => AZ_MONTHS.indexOf(String(word).toLocaleLowerCase("az"));
  const last = bakuDate(end);
  for (const m of String(text ?? "").matchAll(/(\d{1,2})\s*(\p{L}+)?\s*[-–—]\s*(\d{1,2})\s*(\p{L}+)/gu)) {
    const [startMonth, endMonth] = [month(m[2] ?? m[4]), month(m[4])];
    if (startMonth < 0 || endMonth !== last.getUTCMonth() || Number(m[3]) !== last.getUTCDate()) continue;
    const year = last.getUTCFullYear() - (startMonth > endMonth ? 1 : 0);
    return new Date(Date.UTC(year, startMonth, Number(m[1])) - 4 * 3600_000).toISOString();
  }
  return null;
}

/**
 * The days printed on the market's biggest leaflet, as { start, end } (ISO or
 * null). `start` only when the leaflet's title or description states it: the
 * campaign's start_date is the hour we first read it (Araz prints 17 December,
 * we read it on the 16th).
 */
export function catalogPeriod(m) {
  const count = new Map();
  for (const it of m.items) count.set(it.catalog_campaign_id, (count.get(it.catalog_campaign_id) ?? 0) + 1);
  const [main] = [...count].sort((a, b) => b[1] - a[1])[0] ?? [];
  const leaflet = main && (m.catalogs ?? []).find((c) => c.id === main);
  if (!leaflet?.end_date || leaflet.estimated) return { start: null, end: null };
  const end = leaflet.end_date;
  return { start: startFromText(leaflet.title, end) ?? startFromText(leaflet.description, end), end };
}

/** "10–23 dekabr 2026", "17 dekabr 2026 – 2 yanvar 2027", "2 yanvar 2027-dək"; without the year when `year` is false. */
export function periodText({ start, end }, year = true) {
  if (!end) return "";
  const y = (iso) => (year ? ` ${bakuDate(iso).getUTCFullYear()}` : "");
  if (!start) return year ? `${azDay(end)}${y(end)}-dək` : `${azDay(end)}${azDay(end).endsWith("aprel") ? "ədək" : "adək"}`;
  const [a, b] = [bakuDate(start), bakuDate(end)];
  if (a.getUTCFullYear() !== b.getUTCFullYear()) return `${azDay(start)}${y(start)} – ${azDay(end)}${y(end)}`;
  if (a.getUTCMonth() !== b.getUTCMonth()) return `${azDay(start)} – ${azDay(end)}${y(end)}`;
  return `${a.getUTCDate() === b.getUTCDate() ? "" : `${a.getUTCDate()}–`}${azDay(end)}${y(end)}`;
}

/** The dates matter more in a search result than "| Dropy.az", the site name Google shows anyway. */
export function jurnalTitle(name, period, year) {
  const base = `${name} endirim jurnalı (kataloq)`;
  const long = `${base} ${periodText(period) || year}`;
  const short = `${base} ${periodText(period, false) || year}`;
  return [`${long} | Dropy.az`, long, `${short} | Dropy.az`, short].find((t) => t.length <= 60) ?? short;
}

/** "49 ₼", "19,99 ₼", "2 300 ₼". */
export function manat(v) {
  const n = Number(v);
  if (!Number.isFinite(n) || n <= 0) return "";
  const [whole, cents] = n.toFixed(2).split(".");
  return `${whole.replace(/\B(?=(\d{3})+$)/g, " ")}${cents === "00" ? "" : `,${cents}`} ₼`;
}

function itemPrice(it) {
  const now = manat(it.price);
  const old = manat(it.old_price);
  if (now && old && Number(it.old_price) > Number(it.price)) return `<s>${old}</s> <b>${now}</b>`;
  if (now) return `<b>${now}</b>`;
  return esc(it.discount_label ?? "");
}

function itemCard(it, storeLogo, href = "") {
  const img = isHttpUrl(it.image_url) ? it.image_url : isHttpUrl(storeLogo) ? storeLogo : "/assets/icon.png";
  return `        <article class="card">
          <div class="card-img"><img src="${esc(thumb(img))}" alt="${esc(it.title)}" loading="lazy" referrerpolicy="no-referrer" /><span class="badge">${esc(badge(it))}</span></div>
          <div class="card-body">
            <h3>${href ? `<a href="${href}">${esc(it.title)}</a>` : esc(it.title)}</h3>
            <span class="price">${itemPrice(it)}</span>
          </div>
        </article>
`;
}

/** ItemList of the jurnal products shown on the page (they have no pages of their own, so no url). */
export function jurnalItemListLd(name, items, path) {
  const priced = items.filter((it) => manat(it.price)).slice(0, JURNAL_LD_MAX);
  return jsonLd({
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    url: `${SITE}${path}`,
    numberOfItems: priced.length,
    itemListElement: priced.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: `${it.title} — ${manat(it.price)}`,
    })),
  });
}

/** The market's own catalog files (market_catalogs RPC, migration 0092): one button each. */
export function catalogLinks(catalogs, name) {
  const list = (catalogs ?? []).filter((c) => isHttpUrl(c.source_url));
  if (!list.length) return "";
  const many = list.length > 1;
  // File names in titles ("(rahat_market_19_noyabr_2_dekabr)") read as junk; a shared
  // "Bravo-da yeni il təmizliyi- " prefix leaves just "Ekspress", "Hiper"...
  const clean = list.map((c) => String(c.title ?? "").replace(/\s*\([^)]*_[^)]*\)/g, "").trim());
  const dash = clean.map((t) => t.lastIndexOf("- "));
  const prefix = many && dash.every((i) => i > 0) && new Set(clean.map((t, k) => t.slice(0, dash[k]))).size === 1;
  const titles = clean.map((t, k) => (prefix ? `${t.slice(dash[k] + 2).trim()} jurnalı` : t || "Jurnal"));
  return `      <section class="catalogs">
        <h2>${esc(name)} endirim jurnalını vərəqləyin</h2>
        <div class="stores">${list
          .map((c, k) => {
            const pdf = /\.pdf(\?|#|$)/i.test(c.source_url);
            const label = many ? titles[k] : pdf ? "Jurnalı yükləyin (PDF)" : "Jurnala baxın";
            return `<a class="btn" href="${esc(c.source_url)}" target="_blank" rel="nofollow noopener">${esc(label)}${many && pdf ? " (PDF)" : ""}</a>`;
          })
          .join("")}</div>
        <p class="note">Jurnal mağazanın öz saytında açılır.</p>
      </section>
`;
}

// A new catalog comes 15–32 hours after the old one ends (December 2026). In
// between the page keeps the last one, marked as ended, instead of turning
// empty and noindex. After this many days without a catalog the market is let go.
const LAST_KEEP_DAYS = 60;
const LAST_ITEM_KEYS = ["title", "price", "old_price", "discount_type", "discount_value", "discount_label", "image_url"];

/** What seo/jurnal-last.json remembers of a live market until its next catalog. */
export function lastCatalog(m, now = new Date()) {
  return {
    seen: now.toISOString(),
    store: m.store,
    total: m.total,
    period: catalogPeriod(m),
    subcats: m.subcats,
    items: m.items.slice(0, JURNAL_TOP).map((it) => Object.fromEntries(LAST_ITEM_KEYS.filter((k) => it[k] != null).map((k) => [k, it[k]]))),
  };
}

/** "Bu jurnal 23 dekabrda bitib, yenisi gözlənilir." — the day only if it has really passed. */
function endedText(m, now) {
  return m.period.end && Date.parse(m.period.end) < now.getTime() ? `Bu jurnal ${azInMonth(m.period.end)} bitib, yenisi gözlənilir.` : "Bu jurnal artıq yenilənmir, yenisi gözlənilir.";
}

/**
 * Market pages from the RPC data: markets = [{ store: {slug, name, logo_url},
 * total, subcats: [{name, count}], items: [market_browse rows],
 * catalogs: [{id, title, description, source_url, end_date, estimated}] }].
 * last = seo/jurnal-last.json, for the markets that have no live catalog now.
 */
/** `deals`: store slug → its deals outside the catalog. */
export function buildJurnal(markets, now = new Date(), last = {}, deals = new Map()) {
  const updated = now.toISOString();
  const month = monthYear(now);
  const year = new Date(now.getTime() + 4 * 3600_000).getUTCFullYear();
  const live = markets.filter((m) => m.total > 0).sort((a, b) => b.total - a.total);
  const isLive = new Set(live.map((m) => m.store.slug));
  const ended = Object.entries(last)
    .filter(([slug, m]) => !isLive.has(slug) && now.getTime() - Date.parse(m.seen) < LAST_KEEP_DAYS * 24 * 3600_000)
    .map(([, m]) => ({ ...m, ended: true }));
  const pages = {};
  const hubCrumb = { name: "Endirim jurnalları", path: JURNAL_HUB };

  for (const m of [...live, ...ended]) {
    const path = jurnalPath(m.store.slug);
    const name = m.store.name;
    const shown = m.items.slice(0, JURNAL_TOP);
    const best = m.items.reduce((x, it) => Math.max(x, percentOf(it)), 0);
    const period = m.period ?? catalogPeriod(m);
    const dates = periodText(period);
    const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, hubCrumb, { name, path }]);
    const examples = m.items
      .filter((it) => manat(it.price))
      .slice(0, 2)
      .map((it) => `${it.title.length > 38 ? `${it.title.slice(0, 38).replace(/\s+\S*$/, "")}…` : it.title} ${manat(it.price)}`);
    const others = live.filter((o) => o !== m);
    const otherChips = others.length
      ? `      <h2>Digər marketlərin endirim jurnalları</h2>\n      <div class="chips">${others.map((o) => `<a href="${jurnalPath(o.store.slug)}">${esc(o.store.name)} <b>${o.total}</b></a>`).join("")}</div>\n`
      : "";
    const top = m.ended
      ? endedIntro(m, now) + otherChips + appBanner() + `      <h2>Son jurnalın məhsulları</h2>\n`
      : `      <p class="lead"><b>${m.total}</b> endirimli məhsul${best ? `, ${best}%-dək` : ""}${period.end ? ` · ${azDay(period.end)} tarixinədək` : ""}.</p>
      <p class="intro">${esc(name)} mağazasının bu həftəki endirim jurnalındakı (kataloqundakı) məhsullar burada siyahı şəklində: jurnalı vərəqləmədən məhsulun köhnə və yeni qiymətinə baxın. Məhsullar və qiymətlər Dropy.az tətbiqindəki ilə eynidir və gün ərzində bir neçə dəfə yenilənir; jurnal bitəndə yenisi əlavə olunur. Bütün ${m.total} məhsulu, axtarışı və alış-veriş siyahısını Dropy.az tətbiqinin Market bölməsində tapa bilərsiniz.</p>
` +
      `      <p><a class="btn" href="${appStoreLink(m.store.slug)}" rel="nofollow">Bütün ${m.total} məhsulu tətbiqdə aç</a></p>\n` +
      catalogLinks(m.catalogs, name) +
      (m.subcats.length
        ? `      <div class="chips">${m.subcats.map((c) => `<span>${esc(c.name)} <b>${c.count}</b></span>`).join("")}</div>\n`
        : "") +
      appBanner() +
      `      <h2>Ən böyük endirimlər</h2>\n`;
    pages[path] =
      head({
        // Searches carry the year ("araz market endirim jurnali 2026", Search Console 2026-12-05).
        title: jurnalTitle(name, period, year),
        description: `${name} endirim jurnalı və kataloqu${dates ? `, ${dates}` : ""}: ${m.total} endirimli məhsul${best ? `, ${best}%-dək` : ""}. ${examples.join(", ")}${examples.length ? " və digərləri. " : ""}Hər gün yenilənir.`,
        path,
        extra: `    ${crumbs.ld}\n    ${jsonLd({ "@context": "https://schema.org", "@type": "WebPage", name: `${name} endirim jurnalı ${year}`, url: `${SITE}${path}`, dateModified: updated, inLanguage: "az" })}\n${m.ended ? "" : `    ${jurnalItemListLd(`${name} endirim jurnalı`, shown, path)}\n`}`,
      }) +
      crumbs.html +
      `      <h1>${esc(name)} endirim jurnalı və kataloqu${dates ? `: ${dates}` : ` ${year}`}</h1>
` +
      top +
      `      <div class="grid">\n${shown.map((it) => itemCard(it, m.store.logo_url)).join("")}      </div>\n` +
      (m.total > shown.length && !m.ended
        ? `      <p class="lead"><a href="${appStoreLink(m.store.slug)}" rel="nofollow"><b>Qalan ${m.total - shown.length} məhsul Dropy.az tətbiqində →</b></a> Yeni jurnal çıxanda tətbiq bildiriş göndərir.</p>\n`
        : "") +
      (deals.get(m.store.slug)?.length ? `      <h2>${esc(name)}: digər aksiyalar</h2>\n${grid(deals.get(m.store.slug).slice(0, LIST_CAP), { showStore: false })}` : "") +
      (m.ended ? "" : jurnalFaq(m, period.end ? azDay(period.end) : "", updated) + otherChips) +
      `      <p><a href="/endirimler/${MARKET_CAT}/">Bütün market endirimləri →</a></p>\n` +
      foot(updated);
  }

  {
    const path = JURNAL_HUB;
    const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, hubCrumb]);
    const names = live.map((m) => m.store.name);
    const total = live.reduce((n, m) => n + m.total, 0);
    pages[path] =
      head({
        title: `Market kataloqları və endirim jurnalları (${month}) — ${names.slice(0, 3).join(", ")}${names.length > 3 ? " və digərləri" : ""} | Dropy.az`,
        description: `Marketlərin kataloqları və endirim jurnalları bir yerdə: ${names.join(", ")}. ${total} endirimli məhsul, köhnə və yeni qiymətlə. Hər gün yenilənir.`,
        path,
        extra: `    ${crumbs.ld}\n`,
      }) +
      crumbs.html +
      `      <h1>Market kataloqları və endirim jurnalları (${esc(month)})</h1>
      <p class="lead">${live.length} marketin aktual endirim jurnalı, cəmi <b>${total}</b> endirimli məhsul.</p>
      <p class="intro">Marketlərin endirim jurnallarını (kataloqlarını) bir-bir vərəqləməyə ehtiyac yoxdur: hər marketin jurnalındakı məhsullar köhnə və yeni qiyməti ilə ayrıca səhifədədir. Jurnallar hər gün yoxlanılır, yenisi çıxanda səhifə yenilənir.</p>
` +
      `      <div class="grid">\n${live
        .map((m) => {
          const cover = m.items.find((it) => isHttpUrl(it.image_url))?.image_url ?? m.store.logo_url ?? "/assets/icon.png";
          const dates = periodText(catalogPeriod(m));
          return `        <article class="card">
          <a class="card-img" href="${jurnalPath(m.store.slug)}"><img src="${esc(thumb(cover))}" alt="${esc(m.store.name)} endirim jurnalı" loading="lazy" referrerpolicy="no-referrer" /><span class="badge">${m.total} məhsul</span></a>
          <div class="card-body">
            <h3><a href="${jurnalPath(m.store.slug)}">${esc(m.store.name)} endirim jurnalı</a></h3>
            ${dates ? `<span class="ends">${dates}</span>` : ""}
          </div>
        </article>
`;
        })
        .join("")}      </div>\n` +
      (ended.length
        ? `      <h2>Yeni jurnalı gözlənilən marketlər</h2>\n${ended.map((m) => `      <p><a href="${jurnalPath(m.store.slug)}">${esc(m.store.name)} endirim jurnalı</a> — ${endedText(m, now).replace("Bu jurnal", "son jurnal")}</p>\n`).join("")}`
        : "") +
      appBanner() +
      foot(updated);
  }
  return { pages, live, ended };
}

/** Top of a market page between two catalogs. */
function endedIntro(m, now) {
  return `      <p class="lead"><b>${endedText(m, now)}</b></p>
      <p class="intro">Yeni jurnal çıxan kimi bu səhifədə görünəcək, səhifə gün ərzində bir neçə dəfə yoxlanılır. Aşağıda son jurnalın ${m.total} məhsulu və həmin günlərin qiymətləri var.</p>
`;
}

/**
 * Plain-text answers to what people ask about a market's catalog (no FAQPage
 * schema: Google shows those only for gov/health sites). Only facts we have.
 */
export function jurnalFaq(m, ends, updatedIso) {
  const n = esc(m.store.name);
  const pdf = (m.catalogs ?? []).some((c) => isHttpUrl(c.source_url));
  const qa = [
    [`${n} endirim jurnalı nə vaxta qədər keçərlidir?`, ends ? `Hazırkı jurnal <b>${esc(ends)}</b> tarixinədək keçərlidir. Yeni jurnal çıxanda bu səhifə avtomatik yenilənir (son yenilənmə: ${esc(azDate(updatedIso))}).` : `Jurnal mağaza yenisini çıxarana qədər keçərlidir; bu səhifə gün ərzində bir neçə dəfə yenilənir (son yenilənmə: ${esc(azDate(updatedIso))}).`],
    [`${n} jurnalında neçə endirimli məhsul var?`, `Hazırda <b>${m.total}</b> məhsul.${m.subcats.length ? ` Ən çox: ${m.subcats.slice(0, 3).map((c) => `${esc(c.name)} (${c.count})`).join(", ")}.` : ""}`],
    [`${n} kataloqunu PDF kimi harada tapım?`, pdf ? `Yuxarıdakı «jurnalını vərəqləyin» düyməsi jurnalı mağazanın öz saytında açır. Bu səhifədə isə məhsullar vərəqləmədən, köhnə və yeni qiyməti ilə siyahıdadır.` : `Bu səhifədə jurnalın məhsulları vərəqləmədən, köhnə və yeni qiyməti ilə siyahıdadır; tam siyahı Dropy.az tətbiqindədir.`],
  ];
  return `      <section class="faq">\n        <h2>${n} endirim jurnalı haqqında</h2>\n${qa.map(([q, a]) => `        <h3>${q}</h3>\n        <p class="intro">${a}</p>\n`).join("")}      </section>\n`;
}

/** A market with no live catalog and none to remember keeps its URL (noindex) instead of a 404. */
export function emptyJurnalPage(slug, name, now = new Date()) {
  const path = jurnalPath(slug);
  const crumbs = breadcrumbs([{ name: "Endirimlər", path: "/" }, { name: "Endirim jurnalları", path: JURNAL_HUB }, { name, path }]);
  return (
    head({
      title: `${name} endirim jurnalı | Dropy.az`,
      description: `Yeni ${name} endirim jurnalı tezliklə. Jurnal çıxanda Dropy.az tətbiqi bildiriş göndərir.`,
      path,
      extra: `    <meta name="robots" content="noindex, follow" />\n    ${crumbs.ld}\n`,
    }) +
    crumbs.html +
    `      <h1>${esc(name)} endirim jurnalı</h1>
      <p class="lead">Yeni ${esc(name)} jurnalı hələ çıxmayıb. <a href="${JURNAL_HUB}">Digər marketlərin jurnallarına baxın →</a></p>
` +
    appBanner() +
    foot(now.toISOString())
  );
}

/** Reads the market catalogs; null in a local run. */
export async function fetchMarkets(env = process.env) {
  const db = database(env);
  if (!db) return null;
  const call = async (path, init) => {
    const res = await fetch(`${db.url}/${path}`, { headers: db.headers, ...init });
    if (!res.ok) throw new Error(`${path.split("?")[0]} HTTP ${res.status}`);
    return res.json();
  };
  const overview = await call("rpc/market_overview", { method: "POST", body: "{}" });
  const ids = [...new Set(overview.map((r) => r.store_id))];
  if (!ids.length) return [];
  const stores = await call(`stores?select=id,slug,name,logo_url&id=in.(${ids.join(",")})`);
  const subs = await call("subcategories?select=slug,name_az");
  const subName = new Map(subs.map((s) => [s.slug, s.name_az]));
  let catalogs = [];
  let leaflets = new Map();
  try {
    catalogs = await call("rpc/market_catalogs", { method: "POST", body: "{}" });
    if (catalogs.length) {
      const facts = await call(`campaigns?select=id,description,end_date_estimated&id=in.(${catalogs.map((c) => c.campaign_id).join(",")})`);
      leaflets = new Map(facts.map((f) => [f.id, f]));
    }
  } catch (e) {
    console.error(`market catalog files skipped: ${e.message}`);
  }
  const out = [];
  for (const st of stores) {
    const rows = overview.filter((r) => r.store_id === st.id);
    const items = [];
    for (let page = 0; page < 20; page++) {
      const batch = await call("rpc/market_browse", { method: "POST", body: JSON.stringify({ p_store_id: st.id, p_sort: "discount", p_page: page, p_page_size: JURNAL_PAGE }) });
      items.push(...batch);
      if (batch.length < JURNAL_PAGE) break;
    }
    out.push({
      store: { slug: st.slug, name: st.name, logo_url: st.logo_url },
      total: rows.reduce((n, r) => n + Number(r.items), 0),
      subcats: rows
        .filter((r) => r.subcategory_slug && r.subcategory_slug !== "market-diger")
        .map((r) => ({ name: subName.get(r.subcategory_slug) ?? r.subcategory_slug, count: Number(r.items) }))
        .sort((a, b) => b.count - a.count),
      items,
      catalogs: catalogs.filter((c) => c.store_id === st.id).map((c) => {
        const fact = leaflets.get(c.campaign_id);
        // Dates we could not check are treated as a guess, so they are not printed.
        return { id: c.campaign_id, title: c.title, description: fact?.description ?? "", source_url: c.source_url, end_date: c.end_date, estimated: fact?.end_date_estimated ?? true };
      }),
    });
  }
  return out;
}

// ---------- llms.txt (for AI assistants and AI search, llmstxt.org) ----------

const NL = String.fromCharCode(10);

// They collect pages to train AI. Search engines, and AI search that shows
// links, are welcome (owner, 2026-12-23). Google-Extended and Applebot-Extended
// are only names for this rule: search does not depend on them.
const AI_COLLECTORS = [
  "GPTBot", "ClaudeBot", "Claude-Web", "anthropic-ai", "CCBot", "Bytespider", "Amazonbot", "meta-externalagent", "Google-Extended", "Applebot-Extended",
  "cohere-ai", "cohere-training-data-crawler", "Diffbot", "omgili", "omgilibot", "Timpibot", "ImagesiftBot", "AI2Bot", "PetalBot", "KimiBot",
];

export function robotsTxt() {
  return `User-agent: *
Allow: /
Disallow: /web/

# Collectors that train AI on what they take
${AI_COLLECTORS.map((name) => `User-agent: ${name}`).join("\n")}
Disallow: /

Sitemap: ${SITE}/sitemap.xml
`;
}

export function llmsTxt({ categories, stores, campaigns, jurnal, updated }) {
  const top = [...stores].sort((a, b) => b.items.length - a.items.length).slice(0, 30);
  return `# Dropy.az

> Dropy.az Azərbaycandakı mağazaların endirim, kampaniya və aksiyalarını bir yerə toplayan pulsuz mobil tətbiq və saytdır. Hazırda ${stores.length} mağazanın ${campaigns.length} aktiv endirimi var; məlumat mağazaların öz saytlarından gündə bir neçə dəfə yenilənir. Son yenilənmə: ${updated.slice(0, 10)}.

Dropy.az — "Azərbaycanda endirim harada var?" sualının cavabı: elektronika, geyim, market, kosmetika, ev əşyaları və digər kateqoriyalarda bu günün endirimləri, marketlərin endirim jurnalları (kataloqları) və alış-veriş günləri (Black Friday, 11.11, Yeni il). Tətbiq Google Play və App Store-dadır.

## Əsas səhifələr
- [Bu günün endirimləri](${SITE}/): ən böyük endirimlər, bitmək üzrə olanlar və market kataloqları
- [Endirim kampaniyaları və aksiyalar](${SITE}/endirimler/): mağazaların kampaniyaları
- [Market endirim jurnalları](${SITE}${JURNAL_HUB}): marketlərin kataloqundakı məhsullar köhnə və yeni qiymətlə
- [Mağazalar](${SITE}/magazalar/): endirimi olan bütün mağazalar
- [Dəstək](${SITE}/destek/)

## Kateqoriyalar
${categories.map((c) => `- [${c.name} endirimləri](${SITE}/endirimler/${c.slug}/): ${c.items.length} aktiv endirim`).join(NL)}

## Endirim jurnalları
${jurnal.map((m) => `- [${m.store.name} endirim jurnalı](${SITE}${jurnalPath(m.store.slug)}): ${m.total} məhsul`).join(NL)}

## Mağazalar
${top.map((s) => `- [${s.name} endirimləri](${SITE}${storePath(s.slug)}): ${s.items.length} aktiv endirim`).join(NL)}

## Tətbiq
- [Google Play](${PLAY_URL})
- [App Store](${APP_STORE_URL})
`;
}

// ---------- main ----------

const LAST_DRAW = Date.parse("2026-12-28T20:00:00+04:00");
/** a/index.html as published: once the last invite draw is over its card no longer promises the gift. */
export function inviteCard(html, now) {
  if (now.getTime() < LAST_DRAW) return html;
  return html
    .replaceAll(/content="Dostunuzu dəvət edin, [^"]*"/g, 'content="Mağazaların bütün endirimləri bir tətbiqdə."')
    .replace("/assets/og-gift.png", "/assets/og-image.png");
}

/**
 * A feed that shrank by more than 30% since the last run is more likely cut
 * than real: publishing it would mark thousands of live deals "ended" (audit
 * A6-07). If it is still that small two days later, it is real.
 */
export function feedLooksCut(rows, last, nowMs) {
  return !!last && rows < last.rows * 0.7 && nowMs - Date.parse(last.at) < 48 * 3600_000;
}

/** Every live deal with its text; api.dropy.az gives that only to our own programs (FEED_KEY). */
export async function readFeed(fetchImpl = fetch) {
  const res = await fetchImpl(`https://api.dropy.az/feed?select=${encodeURIComponent(FEED_SELECT)}`, { headers: { "x-dropy-key": process.env.FEED_KEY ?? "" } });
  if (!res.ok) throw new Error(`feed HTTP ${res.status}`);
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length < 50) throw new Error(`feed looks wrong (${Array.isArray(rows) ? rows.length : typeof rows} rows) — refusing to overwrite the site`);
  return rows;
}

/** The addresses for /404.html, by the first two characters of the deal's id: one small file each. */
export function idFiles(idMap) {
  const files = {};
  for (const [id, path] of Object.entries(idMap)) (files[id.slice(0, 2)] ??= {})[id] = path;
  return files;
}

async function main() {
  const rows = await readFeed();

  const lastRunFile = join(ROOT, "seo", "last-run.json");
  const lastRun = existsSync(lastRunFile) ? JSON.parse(readFileSync(lastRunFile, "utf8")) : null;
  if (feedLooksCut(rows.length, lastRun, Date.now())) throw new Error(`feed has ${rows.length} deals, the last run had ${lastRun.rows} — refusing to overwrite the site`);

  // Market catalogs are optional: without the env (local runs) or on an API
  // error the jurnal pages already on disk stay as they are.
  let markets = null;
  try {
    markets = await fetchMarkets();
  } catch (e) {
    console.error(`market catalogs skipped: ${e.message}`);
  }
  // The pages are not in git: without the catalogs and without earlier pages
  // on disk the published site would lose them, so the last one stays instead.
  if (!markets && !existsSync(join(ROOT, JURNAL_HUB))) throw new Error("no market catalogs (FEED_KEY, or the API) — refusing to publish without them");

  // The stores' own facts, photos and last check (without them nothing is published, like without the catalogs).
  const facts = await fetchFacts({ rows: rows.length });
  if (facts) {
    for (const r of rows) Object.assign(r, facts.get(r.id));
    const unseen = unseenIds(rows, new Date());
    for (const r of rows) r.unseen = unseen.has(r.id);
  }

  // Built once for the list of live markets, and again after buildSite() so the
  // jurnal pages' footers carry the site-wide popular links too.
  const lastFile = join(ROOT, "seo", "jurnal-last.json");
  const lastCatalogs = existsSync(lastFile) ? JSON.parse(readFileSync(lastFile, "utf8")) : {};
  const startedAt = new Date();
  let jurnal = markets ? buildJurnal(markets, startedAt, lastCatalogs) : null;
  const jurnalStores = new Map((jurnal?.live ?? []).map((m) => [m.store.slug, m.total]));

  const jurnalNames = new Map([...(jurnal?.live ?? []), ...(jurnal?.ended ?? [])].map((m) => [m.store.slug, m.store.name]));
  const jurnalTop = topCatalogItems(jurnal?.live ?? []);
  const { pages, categories, stores, storeCats, campaigns, variants, updated } = buildSite(rows, new Date(), { jurnalStores, jurnalNames, jurnalTop });

  // Stores keep their URL forever (see header comment).
  const registryFile = join(ROOT, "seo", "stores.json");
  const registry = existsSync(registryFile) ? JSON.parse(readFileSync(registryFile, "utf8")) : {};
  for (const s of stores) registry[s.slug] = s.name;

  if (markets) jurnal = buildJurnal(markets, startedAt, lastCatalogs, new Map(stores.map((s) => [s.slug, s.items])));

  // Regenerated wholesale, so a category that disappears doesn't linger.
  rmSync(join(ROOT, "endirimler"), { recursive: true, force: true });
  rmSync(join(ROOT, "magazalar"), { recursive: true, force: true });
  rmSync(join(ROOT, "magaza"), { recursive: true, force: true });
  rmSync(join(ROOT, "kampaniya"), { recursive: true, force: true });
  for (const [path, html] of Object.entries(pages)) write(path, html);

  // Market jurnal pages: regenerated wholesale when the RPCs answered; a
  // market that once had a page keeps its URL (seo/jurnal.json).
  const jurnalFile = join(ROOT, "seo", "jurnal.json");
  const jurnalRegistry = existsSync(jurnalFile) ? JSON.parse(readFileSync(jurnalFile, "utf8")) : {};
  if (jurnal) {
    rmSync(join(ROOT, JURNAL_HUB), { recursive: true, force: true });
    for (const [path, html] of Object.entries(jurnal.pages)) write(path, html);
    for (const m of jurnal.live) {
      jurnalRegistry[m.store.slug] = m.store.name;
      lastCatalogs[m.store.slug] = lastCatalog(m, startedAt);
    }
    writeFileSync(lastFile, JSON.stringify(lastCatalogs) + "\n");
    for (const [slug, name] of Object.entries(jurnalRegistry)) {
      if (!jurnalNames.has(slug)) write(jurnalPath(slug), emptyJurnalPage(slug, name));
    }
    writeFileSync(jurnalFile, JSON.stringify(Object.fromEntries(Object.entries(jurnalRegistry).sort()), null, 2) + "\n");
  }
  const jurnalUrls = existsSync(join(ROOT, JURNAL_HUB, "index.html"))
    ? [JURNAL_HUB, ...Object.keys(jurnalRegistry).filter((s) => !jurnal || jurnalNames.has(s)).map((s) => jurnalPath(s))]
    : [];

  // The last deals of every store, for the day they end (seo/past.mjs). The seed
  // holds the stores whose deals ended before this was remembered.
  const lastStoresFile = join(ROOT, "seo", "store-last.json");
  const readJson = (file, empty) => (existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : empty);
  const lastStores = { ...readJson(join(ROOT, "seo", "past-seed.json"), {}), ...readJson(lastStoresFile, {}) };
  for (const s of stores) lastStores[s.slug] = pastStore(s, startedAt);
  writeFileSync(lastStoresFile, JSON.stringify(lastStores) + "\n");
  const pastUrls = [];

  const active = new Set(stores.map((s) => s.slug));
  for (const [slug, name] of Object.entries(registry)) {
    if (active.has(slug)) continue;
    const past = usefulPast(lastStores[slug], startedAt);
    const html = marketStores.has(slug) ? redirectPage(storePath(slug)) : past ? pastStorePage(slug, name, past, startedAt) : emptyStorePage(slug, name, updated);
    write(storeAddress(slug), html);
    if (past && !marketStores.has(slug)) pastUrls.push(storeAddress(slug));
  }
  writeFileSync(registryFile, JSON.stringify(Object.fromEntries(Object.entries(registry).sort()), null, 2) + "\n");

  // A store × category page that drops under STORE_CAT_MIN deals keeps its URL
  // (noindex, follow) and points to the store page instead of turning into a 404.
  const scFile = join(ROOT, "seo", "store-cats.json");
  const scRegistry = existsSync(scFile) ? JSON.parse(readFileSync(scFile, "utf8")) : {};
  for (const sc of storeCats) scRegistry[sc.path] = { store: sc.store.name, storeSlug: sc.store.slug, cat: sc.cat.name_az ?? sc.cat.slug, catSlug: sc.cat.slug };
  const liveSc = new Set(storeCats.map((sc) => sc.path));
  for (const [path, e] of Object.entries(scRegistry)) {
    if (!liveSc.has(path)) write(path, emptyStoreCatPage(path, e, updated));
  }
  writeFileSync(scFile, JSON.stringify(Object.fromEntries(Object.entries(scRegistry).sort()), null, 2) + "\n");

  // Ended campaigns keep their page for ENDED_KEEP_DAYS ("bitib" + live
  // alternatives, noindex) so a visitor from Google doesn't hit a 404 the
  // day after a deal ends; then the page is dropped.
  const campaignFile = join(ROOT, "seo", "campaigns.json");
  const seen = existsSync(campaignFile) ? JSON.parse(readFileSync(campaignFile, "utf8")) : {};
  const nowMs = Date.parse(updated);
  for (const c of campaigns) {
    const prev = seen[c.id];
    const path = campaignPath(c);
    const aliases = [...new Set([...(prev?.aliases ?? []), ...(prev?.path && prev.path !== path ? [prev.path] : [])])].filter((a) => a !== path);
    seen[c.id] = {
      path,
      ...(aliases.length ? { aliases } : {}),
      title: c.title,
      storeSlug: c.stores.slug,
      storeName: c.stores.name,
      catSlug: c.categories.slug,
      catName: c.categories.name_az,
      lastSeen: updated,
    };
  }
  const activeIds = new Set(campaigns.map((c) => c.id));
  const liveInFeed = new Set(rows.map((r) => r.id));
  const catTop = new Map(categories.map((c) => [c.slug, spreadByStore(c.items).slice(0, 8)]));
  for (const [id, entry] of Object.entries(seen)) {
    if (activeIds.has(id)) continue;
    if (nowMs - Date.parse(entry.lastSeen) > ENDED_KEEP_DAYS * 24 * 3600_000) {
      delete seen[id];
      continue;
    }
    write(entry.path, endedCampaignPage(entry, catTop.get(entry.catSlug) ?? [], updated, { inApp: liveInFeed.has(id) }));
  }
  writeFileSync(campaignFile, JSON.stringify(seen, null, 1) + "\n");
  // A deal whose title (so its slug) changed keeps its old addresses as real
  // redirect pages: GitHub Pages can't send a 301, and the /404.html JS hop
  // still answers HTTP 404, which Search Console counted as broken pages.
  for (const entry of Object.values(seen)) {
    for (const alias of entry.aliases ?? []) {
      if (!existsSync(join(ROOT, alias, "index.html"))) write(alias, redirectPage(entry.path));
    }
  }
  // A deal's title can change after Google indexed it, which changes its slug
  // (…-coox-… → …-cooox-…) while the trailing id stays. /404.html uses these
  // to send such old URLs to the current page (Search Console, 2026-10-31).
  const idMap = {};
  for (const c of campaigns) idMap[c.id.slice(0, 8)] = campaignPath(c);
  for (const [id, entry] of Object.entries(seen)) if (!idMap[id.slice(0, 8)]) idMap[id.slice(0, 8)] = entry.path;
  mkdirSync(join(ROOT, "kampaniya", "ids"), { recursive: true });
  for (const [start, ids] of Object.entries(idFiles(idMap))) writeFileSync(join(ROOT, "kampaniya", "ids", `${start}.json`), JSON.stringify(ids) + "\n");

  // Preview pages for links shared from the app, one per live deal (every
  // feed row, not only the ones with an SEO page). Regenerated wholesale.
  rmSync(join(ROOT, "a", "k"), { recursive: true, force: true });
  const webPaths = new Map(campaigns.map((c) => [c.id, campaignPath(c)]));
  for (const c of rows) if (c.stores) write(shareLinkPath(c), shareStubPage(c, webPaths.get(c.id)));

  // Three sitemaps under one index (2026-11-10): stores and event pages change
  // daily and matter most, so Google sees them separately from short-lived deals.
  const day = updated.slice(0, 10);
  const sitemaps = {
    "sitemap-stores.xml": ["/", "/haqqimizda/", "/destek/", "/endirimler/", ...EVENTS.map((ev) => `/endirimler/${ev.slug}/`), ...jurnalUrls, "/magazalar/", ...Object.keys(registry).filter((s) => active.has(s) && !marketStores.has(s)).map(storeAddress), ...pastUrls, ...storeCats.map((sc) => sc.path)],
    "sitemap-categories.xml": categories.map((c) => `/endirimler/${c.slug}/`),
    "sitemap-deals.xml": campaigns.filter((c) => !isThinCampaign(c) && !variants.has(c.id)).map((c) => ({ path: campaignPath(c), lastmod: dealLastmod(c, day) })),
  };
  const urls = Object.values(sitemaps).flat().map((u) => (typeof u === "string" ? u : u.path));
  writeFileSync(join(ROOT, "llms.txt"), llmsTxt({ categories, stores, campaigns, jurnal: jurnal?.live ?? [], updated }));
  writeFileSync(join(ROOT, "robots.txt"), robotsTxt());

  const landing = {
    seo: landingBlock(categories, stores, categories.reduce((n, c) => n + c.items.length, 0), jurnal?.live ?? []),
    deals: dealsBlock(landingDeals(campaigns)),
    stores: storesBlock(stores),
  };
  writeFileSync(join(ROOT, "seo", "landing.json"), JSON.stringify(landing, null, 2) + "\n");
  const aboutFile = join(ROOT, "haqqimizda", "index.html");
  writeFileSync(aboutFile, applyLanding(readFileSync(aboutFile, "utf8"), landing));

  // The home page needs the catalogs: without them the one on disk stays.
  const homeFile = join(ROOT, "index.html");
  if (jurnal || !existsSync(homeFile)) {
    const stylesheet = appStylesheet(readFileSync(join(ROOT, "app", "index.html"), "utf8"));
    writeFileSync(homeFile, homePage({
      deals: campaigns, categories, stores, markets: jurnal?.live ?? [],
      stylesheet, fonts: appFonts(readFileSync(join(ROOT, stylesheet), "utf8")), now: startedAt,
    }));
  }

  // Dates of real changes, and the list for IndexNow (seo/indexnow.mjs). Last,
  // when every page is on disk.
  const freshFile = join(ROOT, "seo", "fresh.json");
  const before = readJson(freshFile, null);
  const fresh = freshness(
    Object.values(sitemaps).flat().map((u) => ({ path: u.path ?? u, html: readFileSync(join(ROOT, u.path ?? u, "index.html"), "utf8"), first: u.lastmod })),
    before ?? {},
    day,
  );
  const dates = {};
  for (const [file, list] of Object.entries(sitemaps)) {
    const dated = list.map((u) => ({ path: u.path ?? u, lastmod: fresh.lastmod(u.path ?? u) }));
    dates[file] = dated.reduce((m, u) => (u.lastmod > m ? u.lastmod : m), "");
    writeFileSync(join(ROOT, file), urlsetXml(dated, day));
  }
  writeFileSync(join(ROOT, "sitemap.xml"), sitemapIndexXml(Object.keys(sitemaps), day, dates));
  writeFileSync(freshFile, JSON.stringify(fresh.memory) + "\n");
  // The first run knows no changes: only the pages that are not deals are announced.
  writeFileSync(join(ROOT, "seo", "changed.json"), JSON.stringify(before ? fresh.changed : fresh.changed.filter((p) => !p.startsWith("/kampaniya/"))) + "\n");

  const invite = join(ROOT, "a", "index.html");
  writeFileSync(invite, inviteCard(readFileSync(invite, "utf8"), new Date()));
  writeFileSync(lastRunFile, JSON.stringify({ rows: rows.length, at: updated }) + "\n");
  console.log(`${rows.length} campaigns → ${Object.keys(pages).length} pages, ${Object.keys(registry).length} store URLs, ${urls.length} sitemap URLs`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => {
    console.error(e);
    process.exit(1);
  });
}
