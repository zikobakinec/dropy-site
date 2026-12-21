import { Link, useParams } from "react-router";
import { Browse } from "../components/Browse";
import { Crumbs } from "../components/Crumbs";
import { EmptyState } from "../components/States";
import { useCategories, useCategoryCounts, useFeed } from "../data/queries";
import { DealRow } from "../components/DealRow";
import { MarketBrowse } from "../components/MarketBrowse";
import { categoryArt } from "../lib/categories";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";
import { NotFound } from "./NotFound";

export function CategoryPage() {
  const { slug = "" } = useParams();
  const feed = useFeed();
  const { data: categories, isPending } = useCategories();
  const category = categories?.find((c) => c.slug === slug);
  const paths = usePaths();
  const { t, num } = useT();
  usePageTitle(category ? t("page.dealsOf", { name: category.name }) : null);
  if (!isPending && categories && !category) return <NotFound />;
  const counts = useCategoryCounts();
  const count = counts ? (counts.get(slug) ?? 0) : undefined;
  const isMarket = slug === "market";
  const catalogs = isMarket ? feed.data?.filter((c) => c.category === slug) : undefined;
  const art = category ? categoryArt(category.icon) : undefined;
  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { label: category?.name ?? t("cat.fallback") }]} />
        <div className="page-title">
          {art && <img src={art} alt="" width={72} height={72} />}
          <div>
            <h1>{category?.name ?? " "}</h1>
            {count != null && <p className="page-sub num">{t("count.active", { n: num(count) })}</p>}
          </div>
        </div>
      </header>
      {isMarket && (
        <>
          <div style={{ marginInline: "calc(var(--gutter) * -1)" }}>
            <DealRow id="market-catalogs" title={t("market.catalogs")} deals={catalogs} />
          </div>
          <MarketBrowse />
        </>
      )}
      {!isMarket && <Browse
        items={feed.data}
        isError={feed.isError}
        onRetry={() => feed.refetch()}
        fixed={{ category: slug }}
        empty={
          <EmptyState
            title={t("cat.emptyTitle")}
            text={t("cat.emptyText")}
            action={
              <Link className="btn btn-dark" to={paths.home}>
                {t("cat.all")}
              </Link>
            }
          />
        }
      />}
    </div>
  );
}
