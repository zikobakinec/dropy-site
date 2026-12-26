import { Clock, ImageOff } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useMarketBrowse, useMarketOverview, useMarketSearch, useStores, useSubcategories } from "../data/queries";
import type { MarketItem, MarketSort } from "../data/market";
import { usePaths, useT } from "../i18n";
import { timeLeft } from "../lib/campaign";
import { thumbUrl } from "../lib/image-url";
import { CompareLine } from "./CompareLine";
import { LoadMore } from "./LoadMore";
import { StoreLogo } from "./StoreLogo";
import { ErrorState, SkeletonGrid } from "./States";

const SORTS: MarketSort[] = ["discount", "price", "ending"];

function MarketCard({ item, store }: { item: MarketItem; store?: { name: string; logoUrl?: string } }) {
  const { lang } = useT();
  const paths = usePaths();
  const [src, setSrc] = useState(() => thumbUrl(item.imageUrl, "card"));
  const left = timeLeft({ endsAt: item.endsAt, endDateEstimated: false }, Date.now(), lang);
  const tag = item.discountPct ? `-${item.discountPct}%` : item.rangeLabel;
  return (
    <article className="deal-card" title={item.conditions}>
      <Link className="cover" to={paths.product(`deal:${item.id}`)} aria-label={`${item.title}${store ? `, ${store.name}` : ""}`} />
      <div className="deal-media">
        {src ? (
          <img src={src} alt="" loading="lazy" decoding="async" width={520} height={520} onError={() => setSrc((cur) => (cur && cur !== item.imageUrl ? item.imageUrl : undefined))} />
        ) : (
          <div className="noimg">
            <ImageOff aria-hidden="true" />
          </div>
        )}
        {tag && <span className={tag.startsWith("-") ? "tag" : "tag text"}>{tag}</span>}
      </div>
      <div className="deal-body">
        {store && (
          <div className="deal-store">
            <StoreLogo name={store.name} url={store.logoUrl} size={20} />
            <span>{store.name}</span>
          </div>
        )}
        <h3 className="deal-title">{item.title}</h3>
        <div className="deal-price">
          {item.price && <b className="num">{item.price}</b>}
          {item.oldPrice && item.oldPrice !== item.price && <s className="num">{item.oldPrice}</s>}
        </div>
        <div className="deal-foot">
          <CompareLine dealId={item.id} />
          {left && (
            <div className="deal-meta">
              <Clock aria-hidden="true" />
              {left}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

function MarketGrid({ items }: { items: MarketItem[] }) {
  const { data: stores } = useStores();
  const storeById = useMemo(() => new Map((stores ?? []).map((s) => [s.id, s])), [stores]);
  return (
    <ul className="deal-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {items.map((it) => (
        <li key={it.id}>
          <MarketCard item={it} store={storeById.get(it.storeId)} />
        </li>
      ))}
    </ul>
  );
}

/** Market products that match the search; nothing when there are none. */
export function MarketResults({ search }: { search: ReturnType<typeof useMarketSearch> }) {
  const { t } = useT();
  const items = search.data?.pages.flat() ?? [];
  if (items.length === 0) return null;
  return (
    <section className="section" aria-labelledby="market-results" style={{ paddingTop: 0 }}>
      <div className="section-head">
        <h2 id="market-results">{t("market.products")}</h2>
      </div>
      <MarketGrid items={items} />
      {search.hasNextPage && <LoadMore busy={search.isFetchingNextPage} onMore={() => search.fetchNextPage()} />}
    </section>
  );
}

/** The market catalog products (not in the feed): filter by market and section, paged from market_browse(). */
export function MarketBrowse() {
  const { t, num } = useT();
  const overview = useMarketOverview();
  const { data: stores } = useStores();
  const { data: subs } = useSubcategories();
  const [params, setParams] = useSearchParams();
  const storeSlug = params.get("market");
  const subSlug = params.get("bolme");
  const sortParam = params.get("msort") as MarketSort | null;
  const sort: MarketSort = sortParam && SORTS.includes(sortParam) ? sortParam : "discount";

  const storeById = useMemo(() => new Map((stores ?? []).map((s) => [s.id, s])), [stores]);
  const storeId = storeSlug ? (stores?.find((s) => s.slug === storeSlug)?.id ?? null) : null;
  const subId = subSlug ? (overview.data?.bySub.get(subSlug)?.id ?? null) : null;
  const ready = (!storeSlug || !!stores) && (!subSlug || !!overview.data);
  const browse = useMarketBrowse(storeId, subId, sort, ready);
  const items = browse.data?.pages.flat();

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true, preventScrollReset: true });
  };

  const markets = useMemo(
    () => [...(overview.data?.byStore ?? new Map<string, number>()).entries()].map(([id, n]) => ({ id, n, store: storeById.get(id) })).filter((m) => m.store).sort((a, b) => b.n - a.n),
    [overview.data, storeById],
  );
  const sections = useMemo(() => {
    const names = new Map((subs ?? []).map((s) => [s.slug, s.name]));
    return [...(overview.data?.bySub ?? new Map<string, { id: string | null; count: number }>()).entries()]
      .filter(([slug]) => names.has(slug))
      .map(([slug, e]) => ({ slug, name: names.get(slug)!, n: e.count }))
      .sort((a, b) => (a.slug.endsWith("-diger") ? 1 : 0) - (b.slug.endsWith("-diger") ? 1 : 0) || b.n - a.n);
  }, [overview.data, subs]);

  if (overview.data && overview.data.total === 0) return null;

  return (
    <section className="section" aria-labelledby="market-products" style={{ paddingTop: 0 }}>
      <div className="section-head">
        <div>
          <h2 id="market-products">{t("market.products")}</h2>
          <p>
            {t("market.hint")}
            {overview.data ? ` · ${t("market.count", { n: num(overview.data.total) })}` : ""}
          </p>
        </div>
        <label className="sort">
          <span>{t("f.sort")}</span>
          <select value={sort} onChange={(e) => set("msort", e.target.value === "discount" ? null : e.target.value)}>
            {SORTS.map((s) => (
              <option key={s} value={s}>
                {t(`market.sort.${s}`)}
              </option>
            ))}
          </select>
        </label>
      </div>
      {markets.length > 1 && (
        <div className="sub-chips" role="radiogroup" aria-label={t("market.markets")}>
          <button type="button" role="radio" aria-checked={!storeSlug} className={!storeSlug ? "chip on" : "chip"} onClick={() => set("market", null)}>
            {t("market.allMarkets")}
          </button>
          {markets.map(({ id, n, store }) => (
            <button key={id} type="button" role="radio" aria-checked={storeSlug === store!.slug} className={storeSlug === store!.slug ? "chip on" : "chip"} onClick={() => set("market", store!.slug)}>
              {store!.name} <span className="num">{n}</span>
            </button>
          ))}
        </div>
      )}
      {sections.length > 1 && (
        <div className="sub-chips" role="radiogroup" aria-label={t("market.sections")}>
          <button type="button" role="radio" aria-checked={!subSlug} className={!subSlug ? "chip on" : "chip"} onClick={() => set("bolme", null)}>
            {t("market.allSections")}
          </button>
          {sections.map((s) => (
            <button key={s.slug} type="button" role="radio" aria-checked={subSlug === s.slug} className={subSlug === s.slug ? "chip on" : "chip"} onClick={() => set("bolme", s.slug)}>
              {s.name} <span className="num">{s.n}</span>
            </button>
          ))}
        </div>
      )}
      <div style={{ height: "1rem" }} />
      {browse.isError ? (
        <ErrorState onRetry={() => browse.refetch()} compact />
      ) : !items ? (
        <SkeletonGrid count={12} />
      ) : items.length === 0 ? (
        <div className="state compact">
          <h3>{t("market.empty")}</h3>
        </div>
      ) : (
        <>
          <MarketGrid items={items} />
          {browse.hasNextPage && <LoadMore busy={browse.isFetchingNextPage} onMore={() => browse.fetchNextPage()} />}
        </>
      )}
    </section>
  );
}
