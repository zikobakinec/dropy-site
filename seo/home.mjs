// The home page, "/": ready HTML with today's deals, drawn with the stylesheet
// of dropy.az/app so both look the same. Until 2026-12-23 "/" was a script
// redirect to /app/ and search engines saw an empty page (SEO audit, issue 1).
// Accounts, saved deals, filters and the other languages stay in /app/.
import {
  APP_STORE_URL, EVENTS, JURNAL_HUB, PLAY_URL, SITE, azDay, badge, campaignPath, catalogPeriod, esc, eventInSeason, eventYear, inEvent,
  isHttpUrl, jsonLd, jurnalPath, percentOf, periodText, pricePair, sharperLogo, thumb, urlSlug, OG_IMAGE,
} from "./generate.mjs";

const DAY = 24 * 3600_000;
const ROW = 12;
const TOP = 24;

// Same art, colours and short names as the app (web/app/src/lib/categories.ts), by category slug.
const ART = {
  market: ["market", "#E4F1EC"], elektronika: ["elektronika", "#E5ECF7"], "meiset-texnikasi": ["meiset", "#F5EDDC"], "ev-ve-bag": ["ev", "#E8EFE6"],
  "temir-tikinti": ["temir", "#EEEBE6"], geyim: ["geyim", "#F6E6EA"], gozellik: ["gozellik", "#EFE8F6"], sehiyye: ["saglam", "#F7E5E5"],
  "usaq-mehsullari": ["usaq", "#FBE9E0"], idman: ["idman", "#E5ECF7"], heyvanlar: ["heyvan", "#F3EADF"], avtomobil: ["avto", "#E7EAF0"],
  restoran: ["restoran", "#F8ECDC"], eylence: ["eylence", "#F6E6EA"], "seyahet-turizm": ["seyahet", "#E3EEF4"], xidmetler: ["temir", "#EEEBE6"],
};
const shortName = (name) => name.split(/\s+və\s+|[-,]/)[0].trim();

// The icons of the app (lucide.dev, ISC licence).
const ICONS = {
  search: '<path d="m21 21-4.34-4.34"/><circle cx="11" cy="11" r="8"/>',
  grid: '<rect width="7" height="7" x="3" y="3" rx="1"/><rect width="7" height="7" x="14" y="3" rx="1"/><rect width="7" height="7" x="14" y="14" rx="1"/><rect width="7" height="7" x="3" y="14" rx="1"/>',
  store: '<path d="M15 21v-5a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v5"/><path d="M17.774 10.31a1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.451 0 1.12 1.12 0 0 0-1.548 0 2.5 2.5 0 0 1-3.452 0 1.12 1.12 0 0 0-1.549 0 2.5 2.5 0 0 1-3.77-3.248l2.889-4.184A2 2 0 0 1 7 2h10a2 2 0 0 1 1.653.873l2.895 4.192a2.5 2.5 0 0 1-3.774 3.244"/><path d="M4 10.95V19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8.05"/>',
  bookmark: '<path d="M17 3a2 2 0 0 1 2 2v15a1 1 0 0 1-1.496.868l-4.512-2.578a2 2 0 0 0-1.984 0l-4.512 2.578A1 1 0 0 1 5 20V5a2 2 0 0 1 2-2z"/>',
  user: '<circle cx="12" cy="8" r="5"/><path d="M20 21a8 8 0 0 0-16 0"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  left: '<path d="m15 18-6-6 6-6"/>',
  right: '<path d="m9 18 6-6-6-6"/>',
  book: '<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
};
const icon = (name) => `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;

/** A page of dropy.az/app. Its deep links have no file, so the address travels in ?p= as in /404.html. */
const appLink = (path) => `/app/?p=${encodeURIComponent(path)}`;

/** The app's built stylesheet: its name changes with every build, so it is read from app/index.html. */
export function appStylesheet(appHtml) {
  const href = appHtml.match(/<link rel="stylesheet"[^>]*href="(\/app\/assets\/[^"]+\.css)"/)?.[1];
  if (!href) throw new Error("app/index.html names no stylesheet, the home page would have no design");
  return href;
}

/** Typeface files with the Azerbaijani letters, from that stylesheet: asked for early so the text does not jump. */
export const appFonts = (css) => [...new Set(css.match(/\/app\/assets\/(?:fraunces|manrope)-latin(?:-ext)?-wght-normal-[\w-]+\.woff2/g))];

/**
 * Ids of the live deals their store's last check did not find: every store is
 * read once a day, so not seen for 26 hours = gone (or never checked). When
 * most deals look unseen the check itself did not run: one more day is allowed.
 * null = no database address (a local run).
 */
export async function fetchUnseen({ live, now = new Date(), env = process.env, get = fetch, hours = 26 }) {
  const { SUPABASE_URL: url, SUPABASE_ANON_KEY: key } = env;
  if (!url || !key) return null;
  const since = new Date(now.getTime() - hours * 3600_000).toISOString();
  const ids = new Set();
  for (let offset = 0; ; offset += 1000) {
    const query = new URLSearchParams({ select: "id", status: "eq.approved", end_date: `gt.${now.toISOString()}`, or: `(last_verified_at.lt.${since},last_verified_at.is.null)`, order: "id", limit: "1000", offset: String(offset) });
    const res = await get(`${url}/rest/v1/campaigns?${query}`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`deals not seen at the last check: HTTP ${res.status}`);
    const page = await res.json();
    page.forEach((r) => ids.add(r.id));
    if (page.length < 1000) break;
  }
  return ids.size > live / 2 && hours < 50 ? fetchUnseen({ live, now, env, get, hours: 50 }) : ids;
}

/** "49 ₼", "19,99 ₼", "2 300 ₼". */
export function priceText(v) {
  const [whole, cents] = Number(v).toFixed(2).split(".");
  return `${whole.replace(/\B(?=(\d{3})+$)/g, " ")}${cents === "00" ? "" : `,${cents}`} ₼`;
}

const count = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, " ");
const pricesOf = (c) => pricePair(c.discount_label) ?? pricePair(c.description);

/** Up to `n` deals, one per store in turn, in the given order. */
function takeTurns(deals, n) {
  const queues = new Map();
  for (const c of deals) queues.set(c.stores.slug, [...(queues.get(c.stores.slug) ?? []), c]);
  const picked = [];
  for (let i = 0; picked.length < n; i++) {
    const round = [...queues.values()].map((q) => q[i]).filter(Boolean);
    if (!round.length) break;
    picked.push(...round);
  }
  return picked.slice(0, n);
}

/**
 * Today's biggest discounts that can be trusted: with both prices, still in the
 * store at its last check (`unseen` = ids it did not find) and at least two days old.
 */
export function topDeals(deals, { unseen, now }, n = TOP) {
  const good = deals.filter(
    (c) => isHttpUrl(c.image_url) && pricesOf(c) && percentOf(c) > 0 && !unseen.has(c.id) && Date.parse(c.end_date) > now.getTime() && Date.parse(c.created_at) <= now.getTime() - 2 * DAY,
  );
  return takeTurns(good.sort((a, b) => percentOf(b) - percentOf(a)), n);
}

function endingDeals(deals, { unseen, now }) {
  const left = (c) => Date.parse(c.end_date) - now.getTime();
  const soon = deals.filter((c) => !c.end_date_estimated && left(c) > 0 && left(c) < 7 * DAY && isHttpUrl(c.image_url) && pricesOf(c) && !unseen.has(c.id));
  return takeTurns(soon.sort((a, b) => left(a) - left(b) || percentOf(b) - percentOf(a)), ROW);
}

function newDeals(deals, { unseen, now }) {
  const fresh = deals.filter((c) => isHttpUrl(c.image_url) && pricesOf(c) && !unseen.has(c.id) && Date.parse(c.end_date) > now.getTime());
  return takeTurns(fresh.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)), ROW);
}

function logo(store, size) {
  const style = `style="--s:${size / 16}rem"`;
  if (isHttpUrl(store.logo_url)) return `<span class="logo" ${style}><img src="${esc(thumb(sharperLogo(store.logo_url), 160))}" alt="" width="${size}" height="${size}" loading="lazy" decoding="async" /></span>`;
  const initials = store.name.replace(/[^\p{L}\p{N}\s]/gu, "").split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0].toLocaleUpperCase("az")).join("");
  return `<span class="logo initials tone-${[...store.name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 3}" ${style} aria-hidden="true">${esc(initials || "?")}</span>`;
}

function dealCard(c) {
  const prices = pricesOf(c);
  const off = badge(c);
  const end = c.end_date_estimated ? "" : `${icon("clock")}Son gün: ${azDay(c.end_date)}`;
  return `<li class="carousel-slide"${c.end_date_estimated ? "" : ` data-end="${esc(c.end_date)}"`}><article class="deal-card">
<div class="deal-media"><img src="${esc(thumb(c.image_url, 520))}" alt="${esc(c.title)}" width="520" height="520" loading="lazy" decoding="async" /><span class="${off.startsWith("-") ? "tag" : "tag text"}">${esc(off)}</span></div>
<div class="deal-body"><div class="deal-store">${logo(c.stores, 20)}<span>${esc(c.stores.name)}</span></div>
<h3 class="deal-title"><a href="${esc(campaignPath(c))}">${esc(c.title)}</a></h3>
<div class="deal-price">${prices ? `<b class="num">${priceText(prices.newPrice)}</b><s class="num">${priceText(prices.oldPrice)}</s>` : ""}</div>
<div class="deal-meta">${end}</div></div></article></li>`;
}

function catalogCard(m) {
  const cover = m.items.find((it) => isHttpUrl(it.image_url))?.image_url ?? m.store.logo_url;
  const dates = periodText(catalogPeriod(m));
  return `<li class="carousel-slide"><article class="deal-card">
<div class="deal-media">${isHttpUrl(cover) ? `<img src="${esc(thumb(cover, 520))}" alt="${esc(m.store.name)} endirim jurnalı" width="520" height="520" loading="lazy" decoding="async" />` : ""}<span class="tag text">${count(m.total)} məhsul</span></div>
<div class="deal-body"><div class="deal-store">${logo(m.store, 20)}<span>${esc(m.store.name)}</span></div>
<h3 class="deal-title"><a href="${jurnalPath(m.store.slug)}">${esc(m.store.name)} endirim jurnalı</a></h3>
<div class="deal-meta">${dates ? icon("clock") + dates : ""}</div></div></article></li>`;
}

function row({ id, title, hint, cards, more }) {
  if (!cards.length) return "";
  return `<section class="section" aria-labelledby="${id}"><div class="shell">
<div class="section-head"><div><h2 id="${id}">${esc(title)}</h2>${hint ? `<p>${esc(hint)}</p>` : ""}</div>
<div class="section-tools">${more ? `<a class="link" href="${esc(more.href)}">${esc(more.label)}</a>` : ""}<button type="button" class="icon-btn" data-row="-1" aria-label="${esc(title)}: əvvəlkilər">${icon("left")}</button><button type="button" class="icon-btn" data-row="1" aria-label="${esc(title)}: sonrakılar">${icon("right")}</button></div></div>
<div class="carousel"><div class="carousel-viewport" tabindex="0" role="region" aria-labelledby="${id}"><ul class="carousel-track">${cards.join("\n")}</ul></div></div>
</div></section>
`;
}

const BADGE = {
  ios: '<path d="M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.65.8-3.33.8-.7 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.18-1.54 2.67-.39 6.62 1.1 8.79.74 1.06 1.6 2.25 2.74 2.2 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.7.71 2.87.69 1.19-.02 1.94-1.07 2.66-2.14.84-1.23 1.19-2.42 1.2-2.48-.03-.01-2.3-.88-2.3-3.53zM14.2 6.15c.6-.74 1.01-1.75.9-2.77-.87.04-1.94.58-2.56 1.31-.56.65-1.05 1.69-.92 2.69.97.07 1.97-.49 2.58-1.23z"/>',
  android: '<path d="M3.6 2.2a1.5 1.5 0 0 0-.6 1.25v17.1c0 .52.23.98.6 1.25l9.6-9.8-9.6-9.8zm10.65 8.73 2.7-2.76L5.43 1.55l8.82 9.38zm0 2.14-8.82 9.38 11.52-6.62-2.7-2.76zm6.1-2.34-2.47-1.42-2.95 3.02 2.95 3.02 2.47-1.42c.78-.45.78-1.75 0-2.2z"/>',
};
const storeBadges = (cls) =>
  `<a class="${cls}" href="${APP_STORE_URL}" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${BADGE.ios}</svg><span><small>Yükləyin</small>App Store</span></a>` +
  `<a class="${cls}" href="${PLAY_URL}" rel="noopener"><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">${BADGE.android}</svg><span><small>Yükləyin</small>Google Play</span></a>`;

// What differs from the app: rows scroll by themselves (no carousel script), the whole card is one text link.
const CSS = `ul{list-style:none;margin:0;padding:0}
.carousel-viewport{overflow-x:auto;scroll-snap-type:x proximity;scrollbar-width:none}
.carousel-viewport::-webkit-scrollbar{display:none}
.carousel-track{touch-action:auto}
.carousel-slide{scroll-snap-align:start;scroll-margin-left:.5rem}
.deal-title a::after{content:"";position:absolute;inset:0;z-index:1}
.lang-menu summary{list-style:none;cursor:pointer}
.lang-menu summary::-webkit-details-marker{display:none}
details.lang-menu{position:relative}
.lang-menu div{position:absolute;right:0;top:3rem;z-index:60;display:grid;min-width:10rem;padding:.5rem;background:var(--surface);border:1px solid var(--border);border-radius:var(--r-md);box-shadow:var(--lift)}
.lang-menu div a{padding:.6rem .7rem;font-weight:600;font-size:.93rem}
.hero h1{max-width:9.6em}
.ru-bar{margin:0;text-align:center;background:var(--foreground)}
.ru-bar a{display:block;padding:.8rem 1rem;color:#fff;font-weight:650}
.home-about p{max-width:46rem;margin-top:.8rem;color:var(--ink-soft)}
.home-about p a{color:var(--primary-ink);font-weight:650;text-decoration:underline;text-underline-offset:3px}
@media (max-width:1100px){.nav-catalogs{display:none}}`;

// Runs before the page is drawn. It keeps what the old redirect also did: the
// language chosen in the app, sign-in returns, and the old address of the about page.
const WHERE = `(function(){var q=location.search,h=location.hash;
if(/[?&]haqqimizda/.test(q))return location.replace("/haqqimizda/");
if(/access_token=|error_description=/.test(h)||/[?&](code|p|error|token_hash)=/.test(q))return location.replace("/app/"+q+h);
var l=null;try{l=localStorage.getItem("dropy-web-lang")}catch(e){}
if(l==="ru"||l==="en")location.replace("/app/?p="+encodeURIComponent("/"+l))})()`;

// A first visit with a Russian browser: offered, not forced, so everyone and
// every search engine gets the same page at this address.
const RUSSIAN = `(function(){var l="az";try{l=localStorage.getItem("dropy-web-lang")}catch(e){}
if(l==null&&/^ru/i.test((navigator.languages||[navigator.language])[0]||""))document.querySelector(".ru-bar").hidden=false})()`;

const SCRIPT = `document.addEventListener("click",function(e){var t=e.target.closest("[data-row],[data-lang]");if(!t)return;
if(t.dataset.lang){try{localStorage.setItem("dropy-web-lang",t.dataset.lang)}catch(x){}return}
var v=t.closest("section").querySelector(".carousel-viewport");v.scrollBy({left:t.dataset.row*v.clientWidth*.8,behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth"})});
document.querySelector(".hero-search").addEventListener("submit",function(e){e.preventDefault();var q=this.q.value.trim();location.href="/app/?p="+encodeURIComponent("/axtaris"+(q?"?q="+encodeURIComponent(q):""))});
document.querySelectorAll("[data-end]").forEach(function(x){if(Date.parse(x.dataset.end)<Date.now())x.remove()})`;

/**
 * deals = the feed's live rows, categories/stores = buildSite()'s lists,
 * markets = the live catalogs, unseen = ids of deals the last check of their
 * store did not find.
 */
export function homePage({ deals, categories, stores, markets, unseen = new Set(), stylesheet, fonts = [], now }) {
  const check = { unseen, now };
  const top = topDeals(deals, check);
  const shown = new Set(top.map((c) => c.id));
  const rest = (list) => list.filter((c) => !shown.has(c.id));
  const ending = endingDeals(rest(deals), check);
  ending.forEach((c) => shown.add(c.id));
  const season = EVENTS.filter((ev) => eventInSeason(ev, now)).map((ev) => {
    const items = topDeals(rest(deals).filter((c) => inEvent(ev, c)), check, ROW);
    items.forEach((c) => shown.add(c.id));
    return row({ id: `row-${ev.slug}`, title: `${ev.name} endirimləri ${eventYear(ev, now)}`, cards: items.map(dealCard), more: { href: `/endirimler/${ev.slug}/`, label: "Hamısına baxın" } });
  });
  const fresh = newDeals(rest(deals), check);
  const catalogTotal = markets.reduce((n, m) => n + m.total, 0);
  const total = deals.length + catalogTotal;
  const listed = [...top, ...ending];
  const byCount = categories.map((c) => ({ ...c, n: c.items.length + (c.slug === "market" ? catalogTotal : 0) })).filter((c) => c.n > 0).sort((a, b) => b.n - a.n);
  const big = byCount.slice(0, 5);
  const busiest = [...stores].sort((a, b) => b.items.length - a.items.length).slice(0, 18).map((s) => ({ ...s, logo_url: s.items.find((c) => isHttpUrl(c.stores.logo_url))?.stores.logo_url }));
  const names = markets.slice(0, 4).map((m) => `<a href="${jurnalPath(m.store.slug)}">${esc(m.store.name)}</a>`).join(", ");

  const title = `Bakıda endirimlər bu gün: ${stores.length} mağaza bir yerdə | Dropy.az`;
  const amount = total >= 1000 ? `${count(Math.floor(total / 1000) * 1000)}-dən çox endirimi` : `${total} endirimi`;
  const description = `${stores.length} mağazanın ${amount} bir yerdə: marketlər, elektronika, geyim, ev əşyaları. Köhnə və yeni qiymət, son tarix. Hər gün yenilənir.`;
  const ld = jsonLd([
    {
      "@context": "https://schema.org", "@type": "Organization", "@id": `${SITE}/#organization`, name: "Dropy.az", legalName: "«OMNİ GATE» MMC", url: `${SITE}/`, logo: `${SITE}/assets/icon.png`, email: "support@dropy.az",
      sameAs: ["https://www.instagram.com/dropy.az/", "https://www.tiktok.com/@dropy.az", "https://www.youtube.com/@dropyaz"],
      contactPoint: { "@type": "ContactPoint", contactType: "customer support", email: "support@dropy.az", telephone: "+994998151520", availableLanguage: ["az", "ru", "en"] },
    },
    { "@context": "https://schema.org", "@type": "WebSite", name: "Dropy.az", url: `${SITE}/`, inLanguage: "az", publisher: { "@id": `${SITE}/#organization` } },
    {
      "@context": "https://schema.org", "@type": "ItemList", name: "Bu günün endirimləri", numberOfItems: listed.length,
      itemListElement: listed.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: c.title, url: `${SITE}${campaignPath(c)}` })),
    },
  ]);

  return `<!DOCTYPE html>
<html lang="az">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<script>/* where to */${WHERE}</script>
<title>${esc(title)}</title>
<meta name="description" content="${esc(description)}" />
<link rel="canonical" href="${SITE}/" />
<meta name="google-site-verification" content="wCw_REq40FkF7cN2wkxMXclufNYFbNUp9BrQB-nxxAI" />
<meta name="msvalidate.01" content="66354C6981813485B44002104AC64846" />
<meta property="og:type" content="website" />
<meta property="og:title" content="${esc(title)}" />
<meta property="og:description" content="${esc(description)}" />
<meta property="og:url" content="${SITE}/" />
<meta property="og:image" content="${OG_IMAGE}" />
<meta name="twitter:card" content="summary_large_image" />
<meta name="twitter:title" content="${esc(title)}" />
<meta name="twitter:description" content="${esc(description)}" />
<meta name="twitter:image" content="${OG_IMAGE}" />
<meta name="apple-itunes-app" content="app-id=6819821532" />
<meta name="theme-color" content="#fbf7f0" />
<link rel="icon" href="/assets/icon.png" />
<link rel="preconnect" href="https://wsrv.nl" />
${fonts.map((f) => `<link rel="preload" href="${f}" as="font" type="font/woff2" crossorigin />\n`).join("")}<link rel="stylesheet" href="${stylesheet}" />
<style>${CSS}</style>
<script src="/assets/count.js" defer></script>
${ld}
</head>
<body>
<a class="skip" href="#main">Əsas məzmuna keçin</a>
<p class="ru-bar" lang="ru" hidden><a href="${appLink("/ru")}" data-lang="ru">Открыть Dropy.az на русском →</a></p>
<script>/* offer Russian */${RUSSIAN}</script>
<header class="site-header"><div class="shell">
<a class="brand" href="/" aria-label="Dropy.az, ana səhifə"><img src="/assets/icon.png" alt="" width="34" height="34" /><span class="brand-name">Dropy.az</span></a>
<nav class="main-nav" aria-label="Əsas menyu">
<a class="nav-item" href="#home-cats" aria-label="Kateqoriyalar">${icon("grid")}<span class="label">Kateqoriyalar</span></a>
<a class="nav-item nav-catalogs" href="${JURNAL_HUB}">${icon("book")}<span class="label">Kataloqlar</span></a>
<a class="nav-item" href="/magazalar/" aria-label="Mağazalar">${icon("store")}<span class="label">Mağazalar</span></a>
<a class="nav-item" href="${appLink("/yaddas")}" aria-label="Yaddaş">${icon("bookmark")}<span class="label">Yaddaş</span></a>
<a class="nav-item" href="${appLink("/profil")}" aria-label="Hesaba daxil olun">${icon("user")}<span class="label">Hesab</span></a>
<div class="lang-switch" role="group" aria-label="Dil"><a class="on" href="/" lang="az" data-lang="az" aria-current="true" aria-label="Azərbaycanca">AZ</a><a href="${appLink("/ru")}" lang="ru" hreflang="ru" data-lang="ru" aria-label="Русский">RU</a><a href="${appLink("/en")}" lang="en" hreflang="en" data-lang="en" aria-label="English">EN</a></div>
<details class="lang-menu"><summary class="nav-item" aria-label="Dil">AZ</summary><div><a href="${appLink("/ru")}" lang="ru" data-lang="ru">Русский</a><a href="${appLink("/en")}" lang="en" data-lang="en">English</a></div></details>
</nav></div></header>
<main id="main" class="page">
<section class="hero" aria-labelledby="hero-title"><div class="shell"><div>
<h1 id="hero-title">Azərbaycanda bu günün endirimləri</h1>
<p class="hero-lead">Bakıdakı və onlayn mağazaların endirim və kampaniyalarını hər gün öz saytlarından toplayırıq. Məhsulu tapın, köhnə və yeni qiymətə baxın, mağazanın öz səhifəsinə keçin.</p>
<form role="search" class="hero-search" action="/app/axtaris"><label class="sr-only" for="q">Endirim axtarın</label><div class="search-field">${icon("search")}<input id="q" name="q" type="search" placeholder="Məhsul, mağaza və ya kateqoriya: məsələn, qulaqlıq" autocomplete="off" enterkeyhint="search" /><button type="submit" class="btn btn-primary">Axtarın</button></div></form>
<div class="hero-chips"><span>Çox axtarılan:</span>${big.map((c) => `<a class="chip" href="/endirimler/${c.slug}/">${esc(shortName(c.name))}</a>`).join("")}</div>
<p class="hero-stats">Bu gün <b class="num">${count(total)}</b> aktiv endirim, <b class="num">${stores.length}</b> mağazadan. Yenilənib: ${azDay(now.toISOString())}.</p>
</div><div class="hero-art" aria-hidden="true"><div class="hero-stage"><picture><source media="(max-width: 960px)" srcset="data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==" /><img class="hero-poster" src="/app/hero-poster.webp" alt="" width="1000" height="920" fetchpriority="high" decoding="async" /></picture></div></div></div></section>
<section class="section" aria-labelledby="home-cats"><div class="shell">
<div class="section-head"><h2 id="home-cats">Kateqoriyalar</h2></div>
<ul class="cat-grid">${byCount.map((c) => { const [art, tone] = ART[c.slug] ?? ["diger", "#EEEBE6"]; return `<li><a class="cat-tile" href="/endirimler/${c.slug}/" style="--tile:${tone}"><img src="/app/icons-3d/${art}.webp" alt="" width="74" height="74" loading="lazy" decoding="async" /><b>${esc(shortName(c.name))}</b><small class="num">${count(c.n)} endirim</small></a></li>`; }).join("")}</ul>
</div></section>
${row({ id: "row-top", title: "Bu günün ən böyük endirimləri", hint: "Qiyməti mağazanın saytında yoxlanılıb, hər mağazadan növbə ilə", cards: top.map(dealCard), more: { href: "/endirimler/", label: "Hamısına baxın" } })}${row({ id: "row-catalogs", title: "Market kataloqları", hint: "Köhnə və yeni qiymətlə, vərəqləmədən", cards: markets.map(catalogCard), more: { href: JURNAL_HUB, label: "Bütün kataloqlar" } })}${row({ id: "row-ending", title: "Bitməsinə az qalıb", hint: "Növbəti 7 gündə bitən endirimlər", cards: ending.map(dealCard), more: { href: appLink("/axtaris?sort=ending"), label: "Hamısına baxın" } })}${season.join("")}<section class="section" aria-labelledby="home-stores"><div class="shell">
<div class="section-head"><h2 id="home-stores">Ən çox endirimi olan mağazalar</h2><a class="link" href="/magazalar/">Bütün mağazalar</a></div>
<ul class="store-band">${busiest.map((s) => `<li><a class="store-pill" href="/magaza/${urlSlug(s.slug)}/">${logo(s, 38)}<span>${esc(s.name)} <small class="num">${count(s.items.length)}</small></span></a></li>`).join("")}</ul>
</div></section>
${row({ id: "row-new", title: "Yeni gələnlər", hint: "Dropy.az-a son əlavə olunanlar", cards: fresh.map(dealCard), more: { href: appLink("/axtaris?sort=new"), label: "Hamısına baxın" } })}<section class="section home-about" aria-labelledby="home-about"><div class="shell">
<h2 id="home-about">Endirimlər haradan gəlir?</h2>
<p>Dropy.az mağazaların öz saytlarını hər gün oxuyur və endirimdə olan məhsulları bir yerə yığır. Köhnə və yeni qiymət mağazanın yazdığı qiymətdir. Mağazanın saytından silinən endirim burada da bağlanır. Almazdan əvvəl qiyməti mağazanın səhifəsində yoxlayın.</p>
${names ? `<p>Bu həftə marketlərdə nəyin endirimdə olduğunu <a href="${JURNAL_HUB}">market kataloqlarında</a> görə bilərsiniz: ${names} və digərləri. Mağazaların ümumi aksiyaları <a href="/endirimler/">endirim və kampaniyalar</a> səhifəsindədir.</p>` : ""}
<p>Baxmaq üçün qeydiyyat lazım deyil, xidmət pulsuzdur. Necə işlədiyimizi <a href="/haqqimizda/">Haqqımızda</a> səhifəsində oxuya bilərsiniz.</p>
</div></section>
<section class="section" aria-labelledby="app-promo"><div class="shell"><div class="app-promo"><div>
<h2 id="app-promo">Endirim başlayanda xəbəriniz olsun</h2>
<p>Dropy.az tətbiqində izlədiyiniz mağazanın yeni endirimi, qiyməti düşən məhsul və supermarket kataloqları üçün bildiriş alırsınız.</p>
<div class="stores">${storeBadges("store-badge")}</div></div>
<img class="art" src="/app/icons-3d/q-bell.webp" alt="" width="152" height="152" loading="lazy" /></div></div></section>
</main>
<footer class="site-footer"><div class="shell"><div class="footer-grid">
<div class="footer-about"><a class="brand" href="/"><img src="/assets/icon.png" alt="" width="34" height="34" loading="lazy" />Dropy.az</a>
<p>Mağazaların öz saytlarındakı və sosial şəbəkələrindəki endirimlər bir yerdə. Qeydiyyatsız baxın, istədiyinizi mağazanın öz səhifəsində alın.</p>
<div class="stores">${storeBadges("store-badge dark")}</div></div>
<nav aria-labelledby="f-cats"><h3 id="f-cats">Kateqoriyalar</h3><ul>${byCount.slice(0, 7).map((c) => `<li><a href="/endirimler/${c.slug}/">${esc(c.name)}</a></li>`).join("")}</ul></nav>
<nav aria-labelledby="f-site"><h3 id="f-site">Dropy.az</h3><ul><li><a href="/haqqimizda/">Haqqımızda</a></li><li><a href="/magazalar/">Mağazalar</a></li><li><a href="${JURNAL_HUB}">Market kataloqları</a></li><li><a href="/endirimler/">Endirim və kampaniyalar</a></li><li><a href="/yukle/">Tətbiqi yükləyin</a></li><li><a href="https://www.instagram.com/dropy.az/" rel="noopener">Instagram</a></li><li><a href="https://www.tiktok.com/@dropy.az" rel="noopener">TikTok</a></li><li><a href="https://www.youtube.com/@dropyaz" rel="noopener">YouTube</a></li></ul></nav>
<nav aria-labelledby="f-help"><h3 id="f-help">Kömək</h3><ul><li><a href="/destek/">Dəstək</a></li><li><a href="mailto:support@dropy.az">support@dropy.az</a></li><li><a href="https://legal.dropy.az/">Məxfilik siyasəti</a></li><li><a href="https://legal.dropy.az/">İstifadə qaydaları</a></li></ul></nav>
</div><div class="footer-base"><span>© 2026 «OMNİ GATE» MMC</span><span>Qiymətlər və şərtlər mağazaların öz saytlarındakı kimidir; son qiyməti mağazada yoxlayın.</span></div></div></footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
}
