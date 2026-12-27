import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router";
import { AppPromo } from "../components/AppPromo";
import { CategoryTiles } from "../components/CategoryTiles";
import { DealRow } from "../components/DealRow";
import { SearchBox } from "../components/SearchBox";
import { ErrorState } from "../components/States";
import { StoreBand } from "../components/StoreBand";
import { useCategoryCounts } from "../data/browse-queries";
import { useCategories, useFeed, useMarketOverview } from "../data/queries";
import { shortCategoryName } from "../lib/categories";
import { biggestDiscounts, busiestStores, endingSoonRow, featuredRow, newestRow } from "../lib/home";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";
import { HeroArt } from "../components/HeroArt";
import { playHeroIntro } from "../lib/hero-intro";

export function Home() {
  usePageTitle(null);
  const paths = usePaths();
  const { t, num } = useT();
  const feed = useFeed();
  const { data: categories } = useCategories();
  const deals = feed.data;
  const counts = useCategoryCounts();
  const market = useMarketOverview();
  const rows = useMemo(() => {
    if (!deals) return null;
    const now = Date.now();
    return {
      biggest: biggestDiscounts(deals),
      ending: endingSoonRow(deals, now),
      newest: newestRow(deals),
      featured: featuredRow(deals, now),
      stores: busiestStores(deals),
      storeCount: new Set(deals.map((d) => d.storeSlug)).size,
    };
  }, [deals]);
  const topCategories = useMemo(
    () => (categories && counts ? [...categories].filter((c) => c.slug !== "diger").sort((a, b) => (counts.get(b.slug) ?? 0) - (counts.get(a.slug) ?? 0)).slice(0, 5) : []),
    [categories, counts],
  );

  const heroRef = useRef<HTMLElement>(null);
  const played = useRef(false);
  // Feed deals plus the market catalog products; wait for the market count so the number counts up once.
  const total = deals && !market.isPending ? deals.length + (market.data?.total ?? 0) : 0;
  useEffect(() => {
    // Once per visit, when the figures are in.
    if (played.current || !heroRef.current || total === 0) return;
    played.current = true;
    return playHeroIntro(heroRef.current, total);
  }, [total]);

  return (
    <>
      <section className="hero" aria-labelledby="hero-title" ref={heroRef}>
        <div className="shell">
          <div>
            <h1 id="hero-title">{t("home.title")}</h1>
            <p className="hero-lead">{t("home.lead")}</p>
            <SearchBox id="hero-search" size="hero" />
            {topCategories.length > 0 && (
              <div className="hero-chips">
                <span>{t("home.popular")}</span>
                {topCategories.map((c) => (
                  <Link key={c.slug} className="chip" to={paths.category(c.slug)}>
                    {shortCategoryName(c.name)}
                  </Link>
                ))}
              </div>
            )}
            {rows && (
              <p className="hero-stats">
                {t("home.statsBefore")} <b className="num" data-count>{num(total || deals!.length)}</b> {t("home.statsMiddle")} <b className="num">{rows.storeCount}</b> {t("home.statsAfter")}
              </p>
            )}
          </div>
          <HeroArt />
        </div>
      </section>

      {feed.isError ? (
        <div className="shell">
          <ErrorState onRetry={() => feed.refetch()} />
        </div>
      ) : (
        <>
          <section className="section" aria-labelledby="home-cats">
            <div className="shell">
              <div className="section-head">
                <h2 id="home-cats">{t("nav.categories")}</h2>
              </div>
              <CategoryTiles categories={categories} counts={counts} />
            </div>
          </section>
          <DealRow id="row-biggest" title={t("home.biggest")} hint={t("home.biggestHint")} deals={rows?.biggest} more={{ to: `${paths.search()}?sort=discount` }} />
          <DealRow id="row-ending" title={t("home.ending")} hint={t("home.endingHint")} deals={rows?.ending} more={{ to: `${paths.search()}?sort=ending` }} />
          <StoreBand stores={rows?.stores} />
          <DealRow id="row-new" title={t("home.new")} hint={t("home.newHint")} deals={rows?.newest} more={{ to: `${paths.search()}?sort=new` }} />
          <DealRow id="row-featured" title={t("home.featured")} deals={rows?.featured} featured />
          <AppPromo />
        </>
      )}
    </>
  );
}
