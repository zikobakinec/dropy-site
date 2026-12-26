import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { Browse } from "../components/Browse";
import { SearchCompare } from "../components/Compare";
import { Crumbs } from "../components/Crumbs";
import { MarketResults } from "../components/MarketBrowse";
import { EmptyState, SkeletonGrid } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { useSearchCompare } from "../data/compare-queries";
import { useFeed, useMarketSearch, useSearch } from "../data/queries";
import { mergeStoreDeals } from "../lib/search-ranking";
import { matchStoresByName } from "../lib/search-match";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";
import { useDebounced } from "../lib/use-debounced";
import { SORTS, parseFilters } from "../lib/browse";

/** Fewer deals than this: the market products come first, as in the app. */
const FEW_DEALS = 5;

export function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const term = useDebounced(q, 200);
  const feed = useFeed();
  const search = useSearch(term);
  const market = useMarketSearch(term);
  const compare = useSearchCompare(term);
  const paths = usePaths();
  const { t } = useT();
  usePageTitle(q ? t("search.title", { q }) : t("search.all"));

  // Stores whose name is being typed (the app's matchStoresByName): their deals join the results after the title matches.
  const stores = useMemo(() => {
    if (!feed.data || !q) return [];
    const byStore = new Map<string, { name: string; slug: string; logoUrl?: string }>();
    for (const c of feed.data) if (c.store && !byStore.has(c.storeSlug)) byStore.set(c.storeSlug, { name: c.store.name, slug: c.storeSlug, logoUrl: c.store.logoUrl });
    return matchStoresByName([...byStore.values()], q, 6);
  }, [feed.data, q]);

  const items = useMemo(() => {
    if (!q) return feed.data;
    if (!search.data) return undefined;
    const storeSlugs = new Set(stores.map((s) => s.slug));
    const storeDeals = storeSlugs.size ? (feed.data ?? []).filter((c) => storeSlugs.has(c.storeSlug)) : [];
    return mergeStoreDeals(search.data.items, storeDeals);
  }, [q, feed.data, search.data, stores]);

  const sort = parseFilters(params).sort;
  const sortLabel = SORTS.some((s) => s.key === sort) ? t(`sort.${sort}`) : undefined;
  const few = !!q && !!items && items.length < FEW_DEALS;
  const marketFound = !!q && !!market.data?.pages.some((p) => p.length > 0);
  const corrected = q && search.data?.items.length === 0 && !marketFound && !compare ? search.data.corrected : null;

  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { label: q ? t("search.crumb") : t("search.all") }]} />
        <div className="page-title">
          <div>
            <h1>{q ? `«${q}»` : sort !== "relevant" && sortLabel ? sortLabel : t("search.all")}</h1>
            {corrected && (
              <p className="page-sub">
                {t("search.didYouMean")} <Link className="link" to={paths.search(corrected)}>{corrected}</Link>?
              </p>
            )}
          </div>
        </div>
        {stores.length > 0 && (
          <div className="sub-chips" aria-label={t("search.matchingStores")}>
            {stores.map((s) => (
              <Link key={s.slug} className="store-pill" to={paths.store(s.slug)}>
                <StoreLogo name={s.name} url={s.logoUrl} size={30} />
                {s.name}
              </Link>
            ))}
          </div>
        )}
      </header>
      {q && compare && <SearchCompare q={term} found={compare} />}
      {few && market.isPending ? (
        <SkeletonGrid count={8} />
      ) : (
        <>
          {few && <MarketResults search={market} />}
          {!((marketFound || compare) && items?.length === 0) && (
            <Browse
              items={items}
              isError={q ? search.isError : feed.isError}
              onRetry={() => (q ? search.refetch() : feed.refetch())}
              searching={!!q}
              empty={
                <EmptyState
                  art="new"
                  title={q ? t("search.noneQ", { q }) : t("search.none")}
                  text={q ? t("search.noneText") : undefined}
                  action={
                    <Link className="btn btn-dark" to={paths.home}>
                      {t("search.browseCats")}
                    </Link>
                  }
                />
              }
            />
          )}
          {q && !few && items && <MarketResults search={market} />}
        </>
      )}
    </div>
  );
}
