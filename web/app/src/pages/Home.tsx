import { useEffect, useMemo, useRef } from "react";
import { Link } from "react-router";
import { AppPromo } from "../components/AppPromo";
import { CategoryTiles } from "../components/CategoryTiles";
import { DealRow } from "../components/DealRow";
import { SearchBox } from "../components/SearchBox";
import { ErrorState } from "../components/States";
import { StoreBand } from "../components/StoreBand";
import { useCategories, useFeed } from "../data/queries";
import { shortCategoryName } from "../lib/categories";
import { biggestDiscounts, busiestStores, countByCategory, endingSoonRow, featuredRow, newestRow } from "../lib/home";
import { paths } from "../lib/links";
import { usePageTitle } from "../lib/use-page-title";
import { HeroArt } from "../components/HeroArt";
import { playHeroIntro } from "../lib/hero-intro";

export function Home() {
  usePageTitle(null);
  const feed = useFeed();
  const { data: categories } = useCategories();
  const deals = feed.data;
  const rows = useMemo(() => {
    if (!deals) return null;
    const now = Date.now();
    return {
      counts: countByCategory(deals),
      biggest: biggestDiscounts(deals),
      ending: endingSoonRow(deals, now),
      newest: newestRow(deals),
      featured: featuredRow(deals, now),
      stores: busiestStores(deals),
      storeCount: new Set(deals.map((d) => d.storeSlug)).size,
    };
  }, [deals]);
  const topCategories = useMemo(
    () => (categories && rows ? [...categories].filter((c) => c.slug !== "diger").sort((a, b) => (rows.counts.get(b.slug) ?? 0) - (rows.counts.get(a.slug) ?? 0)).slice(0, 5) : []),
    [categories, rows],
  );

  const heroRef = useRef<HTMLElement>(null);
  const played = useRef(false);
  const total = deals?.length ?? 0;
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
            <h1 id="hero-title">Azərbaycandakı endirimləri bir yerdə axtarın</h1>
            <p className="hero-lead">Mağazaların öz saytlarındakı və sosial şəbəkələrindəki kampaniyaları hər gün toplayırıq. Məhsulu tapın, qiyməti müqayisə edin, mağazanın öz səhifəsinə keçin.</p>
            <SearchBox id="hero-search" size="hero" />
            {topCategories.length > 0 && (
              <div className="hero-chips">
                <span>Çox axtarılan:</span>
                {topCategories.map((c) => (
                  <Link key={c.slug} className="chip" to={paths.category(c.slug)}>
                    {shortCategoryName(c.name)}
                  </Link>
                ))}
              </div>
            )}
            {rows && (
              <p className="hero-stats">
                Bu gün <b className="num" data-count>{deals!.length.toLocaleString("az")}</b> aktiv endirim, <b className="num">{rows.storeCount}</b> mağazadan.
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
                <h2 id="home-cats">Kateqoriyalar</h2>
              </div>
              <CategoryTiles categories={categories} counts={rows?.counts ?? null} />
            </div>
          </section>
          <DealRow id="row-biggest" title="Ən böyük endirimlər" hint="Faizə görə, hər mağazadan növbə ilə" deals={rows?.biggest} more={{ to: `${paths.search()}?sort=discount` }} />
          <DealRow id="row-ending" title="Bitmək üzrə" hint="Növbəti 7 gündə bitən endirimlər" deals={rows?.ending} more={{ to: `${paths.search()}?sort=ending` }} />
          <StoreBand stores={rows?.stores} />
          <DealRow id="row-new" title="Yeni gələnlər" hint="Dropy.az-a son əlavə olunanlar" deals={rows?.newest} more={{ to: `${paths.search()}?sort=new` }} />
          <DealRow id="row-featured" title="Önə çıxan kampaniyalar" deals={rows?.featured} featured />
          <AppPromo />
        </>
      )}
    </>
  );
}
