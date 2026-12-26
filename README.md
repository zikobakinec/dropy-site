# dropy.az

Public site for Dropy.az: landing page (`/`, App Store marketing URL) and support page (`/destek/`, App Store support URL). Privacy policy / terms live separately at legal.dropy.az (repo `dropy-legal`).

## About + support pages (web/)

Source is `web/` (Vite + React + TypeScript; the 3D hero is React Three Fiber + GSAP ScrollTrigger, lazy-loaded). The pages themselves are static HTML in `web/haqqimizda/index.html` (the 3D page about the app, dropy.az/haqqimizda/) and `web/destek/index.html`; React mounts only the decorative canvas.

    cd web && npm install
    npm run dev     # local preview (deals/stores/seo blocks are empty in dev)
    npm test        # scene layout + device tier unit tests
    npm run build   # writes haqqimizda/index.html, destek/index.html, assets/web/ into the repo root, then re-applies seo/landing.json

`web/src/ui/` (tokens) is meant to be shared with the planned seller panel (`/panel`, phase 2).

### 3D landing architecture (redesign 2026-11)

The page stays static HTML; React mounts only the decorative `#scene` canvas.

- **Tiers** (`scene/tier.ts`): `high` (16 objects, glass, contact shadows, postprocessing), `low` (9 objects, baked blob shadows, no effects), `none` (no WebGL or `prefers-reduced-motion`: the static still `assets/scene-poster.webp`). `PerformanceMonitor` drops `high` to `low` on slow devices. Force one with `?tier=high|low|none`; it also starts the 3D layer at once, for QA.
- **Loading**: the 3D layer starts on the first interaction (pointer, touch, wheel, scroll or key). Until then the page carries no WebGL cost, which keeps Lighthouse TBT low because Lighthouse renders WebGL without a GPU. A three-dot loader appears only if the canvas takes more than 400 ms. Chunks (gzip): three + R3F ~243 KB, scene ~78 KB, high-tier extras (`scene/high.tsx`) ~6 KB, postprocessing (`scene/Effects.tsx`, high only) ~104 KB.
- **Scene** (`scene/Scene.tsx`): a studio environment from emissive panels prefiltered once with PMREM (`scene/studio.ts`, no HDR files), clearcoat physical materials, 3D text from a bundled Manrope typeface subset to `%-0123456789` (`scene/fonts/`), and the phone (`scene/Phone.tsx`) with its app screen drawn on a canvas (`scene/screen.ts`). To use a real app screenshot, swap in a texture and keep the `repeat`/`offset` scroll.
- **Scroll story** (`scene/story.ts`, unit-tested): `scroll.ts` turns five back-to-back ScrollTriggers into one value `s` = 0..5 (rise, sort, fly, show, exit). Every pose (phone, objects, camera, screen flash and scroll) is a pure function of `s`, so scrolling back replays the story exactly. Lenis smooths wheel scrolling on desktop, driven by `gsap.ticker`; touch devices keep native scroll.
- **Text and polish**: SplitText headline and section-title reveals, run after fonts load. The h1 stays hidden but laid out until it is split (no CLS), with a 2.5 s CSS fallback. Also magnetic store buttons, a cursor ring, deal-card sheen and badge pop (`interactions.ts`, `tilt.ts`), and marquee logos under 64 px replaced by brand monograms (`logos.ts`).
- **Colour**: `tokens.css` keeps the brand coral; `--primary-ink` (#c4451f) and `--primary-display` (#ec5b33) in `site.css` are the text-safe shades (WCAG AA).

To re-render the tier-none still after changing the scene: open `/?tier=high`, scroll to "Kateqoriyanı seç", screenshot the transparent canvas alone, then crop it and save it as WebP (about 960 px wide).

Hosted on GitHub Pages (custom domain in `CNAME`).

## Discount site (dropy.az/app/)

The full desktop-first discount site, a second entry of the same `web/` Vite project, with its own build (`vite.app.config.ts`): source in `web/app/` (`index.html`, `src/`, `public/`), shared tokens, fonts and 3D code imported from `web/src/`. It reads the same data as the app: the edge feed (`api.dropy.az/feed`), Supabase REST for categories, stores and one deal, and the `search_campaigns_corrected` RPC. List, sort and search helpers in `app/src/lib/` are copies of the app's (`dropy-aqreqator/apps/mobile/src/lib`), with the app's tests.

    cd web && npm install
    cp .env.example .env.local      # VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY (public anon key; never commit)
    npm run dev:app                 # http://localhost:5174/app/ (feed through the dev proxy)
    VITE_DATA=fixtures npm run dev:app   # offline, with test data
    npm test                        # unit tests (landing + site)
    npm run e2e                     # Playwright, against a fixtures build (needs a Chromium: PW_CHROMIUM=/path or `npx playwright install chromium`)
    npm run build:app               # writes <repo>/app/ only

Other stores' prices («Harada ucuzdur»): the app's own answers and rules. `app/src/data/compare.ts` asks (`compare_list`, `compared_deals`, `product_prices`, `phone_prices`, `similar_products`, `offer_page`), `app/src/lib/{phone,device}-compare.ts` and `compare-list.ts` are copies of the app's. A row on the four compared categories and above the search results, a line on the cards, a block on the deal page, the list `/app/muqayise` and one product at every store `/app/harada-ucuzdur`. A market's catalog product opens at `/app/mehsul?u=deal:<id>` (price, other stores, similar products, the way to the leaflet).

Publishing: `.github/workflows/app.yml` (Actions → "Build dropy.az/app" → Run workflow) builds with the `SUPABASE_URL` / `SUPABASE_ANON_KEY` secrets, commits `app/` and starts the publishing workflow. Deep links (`/app/kampaniya/<id>`, `/app/magaza/<slug>`, `/app/kateqoriya/<slug>`, `/app/axtaris?q=`, `/app/muqayise`, `/app/harada-ucuzdur?k=`, `/app/mehsul?u=`) reach the app through the `/app/` block in `404.html`, which hands the path to `/app/?p=`. Google sign-in returns to `https://dropy.az/app/`, so that address must be in Supabase Auth → URL Configuration → Redirect URLs.

3D: the hero shows `app/public/hero-poster.webp` (a still of `app/src/hero/HeroScene.tsx`) and starts the live scene on the first interaction, never for reduced motion or without WebGL; a failed WebGL context falls back to the still. To re-render the still: open `/app/?tier=high&still=1`, screenshot the transparent `#hero-scene` element at 2x, save as WebP about 1000 px wide.


## Discount pages (SEO)

`seo/generate.mjs` builds Google-indexable pages from the live feed (`api.dropy.az/feed`, the same rows the app shows):

- `/` (`seo/home.mjs`): the home page. Plain HTML drawn with the app's own built stylesheet, so it looks like dropy.az/app; its first rows show only deals the store's last check found, at least two days old. Search, saved deals, accounts and the Russian and English versions open in `/app/`
- `/endirimler/`: campaigns and promotions
- `/endirimler/<kateqoriya>/`: one page per category
- `/magazalar/` and `/magaza/<slug>/`: the store index and one page per store
- `/kampaniya/<ad>-<id>/`: one page per campaign, with Product data when a price pair is known. The store's own short facts (table), up to six photos and the day the price was last checked come from the public API (`seo/facts.mjs`); a colour or size sold under the same name and price names the oldest one as canonical. Under each deal are up to 8 related ones (`seo/related.mjs`): the same kind of product at the nearest price from other stores, the store's own, and the next two of the shelf — a ring that gives every page at least two links
- `sitemap.xml` and `robots.txt`
- the about page's `<!-- deals:start -->` (8 deal cards) and `<!-- stores:start -->` (logo marquee) blocks, cached in `seo/landing.json` and re-applied by `seo/apply-landing.mjs` after each `web` build
- a marked `<!-- seo:start -->` block of links and structured data in `haqqimizda/index.html`

Cards link to the campaign page, and that page links out to the store. Every page has the Google Play button.

A store keeps its URL after its discounts end (`seo/stores.json`), showing an empty state rather than a 404. An ended campaign keeps its page for 30 days (`seo/campaigns.json`), marked noindex and showing live alternatives, before it is dropped.

`.github/workflows/seo.yml` runs the generator 8 times a day and on every push to `main`, and publishes the whole site (Settings → Pages → Source must be **GitHub Actions**; from a branch the site would lose these pages, because they are not in git). What the generator must remember (`seo/*.json`) is published as one locked file, `seo/state.bin`, and read back from the live site by `seo/state.mjs`; git gets a copy on Sundays. The archive GitHub keeps of every publish is deleted right after it. The same site also goes to our own server in 64 packs (`seo/pack.mjs`, needs `PAGES_KEY`).

It stops, and the last published site stays, when the feed is more than 30% smaller than at the last run (for up to two days), or when the market catalogs cannot be read.

`assets/count.js` counts the plain pages the way the app counts itself: what was seen, no cookie, no id (admin panel → Sayt). `/yukle/` counts only a visitor who comes from dropy.az: the ads and the posts use the same link. Google Play buttons on the site carry `utm_source=dropy.az` (Play Console → Store listings → UTM source).

Run locally: `node seo/state.mjs load`, then `node seo/generate.mjs`. They need `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `FEED_KEY` (the full deal list) and `STATE_KEY` (the locked file) in the environment. Tests: `node --test seo/generate.test.mjs seo/copy.test.mjs seo/publish.test.mjs`.

