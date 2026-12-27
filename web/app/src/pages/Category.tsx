import { useMemo } from "react";
import { Link, useParams } from "react-router";
import { Browse, useShelf } from "../components/Browse";
import { CompareShelf } from "../components/Compare";
import { Crumbs } from "../components/Crumbs";
import { DealRow } from "../components/DealRow";
import { ShelfRow } from "../components/ShelfTiles";
import { EmptyState } from "../components/States";
import { useBrowseTree, useCategoryCounts } from "../data/browse-queries";
import { useFilterNames } from "../data/filter-names";
import { useCategories, useFeed } from "../data/queries";
import { shelfOrder, type Group } from "../lib/browse";
import { categoryArt } from "../lib/categories";
import { COMPARED_SHELVES } from "../lib/compare-list";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";
import { NotFound } from "./NotFound";

/**
 * A category and everything under it: the shelves one step down stand as
 * pictures over the list, the path over the title leads back up. Each step is
 * an address of its own, so the browser's Back goes one step up.
 */
export function CategoryPage() {
  const { slug = "" } = useParams();
  const { data: categories, isPending } = useCategories();
  const category = categories?.find((c) => c.slug === slug);
  const isMarket = slug === "market";
  const shelf = useShelf({ fixed: { cat: slug }, sort: isMarket ? "discount" : "best" });
  const { filters, browse, hrefWith } = shelf;
  const { facets } = browse;
  const names = useFilterNames(facets);
  const { shelves } = useBrowseTree(slug);
  const feed = useFeed({ enabled: isMarket });
  const counts = useCategoryCounts();
  const paths = usePaths();
  const { t, num } = useT();

  const sub = filters.sub.length === 1 ? filters.sub[0]! : null;
  const type = filters.type.length === 1 ? filters.type[0]! : null;
  const up = { ...filters, sub: [], type: [], attrs: {} };
  const steps = [
    { label: category?.name ?? "", to: hrefWith(up) },
    ...(sub ? [{ label: names.valueName("sub", sub), to: hrefWith({ ...filters, type: [], attrs: {} }) }] : []),
    ...(type ? [{ label: names.valueName("type", type), to: "" }] : []),
  ].filter((x) => x.label);
  const title = steps[steps.length - 1]?.label;
  usePageTitle(title ? t("page.dealsOf", { name: title }) : null);

  // A subcategory's kinds, or the subcategories while there is nothing further
  // down. Only what the other filters leave something of.
  const inside = sub ? (shelves.find((s) => s.v === sub)?.types ?? []) : [];
  const level = inside.length > 1 ? "type" : "sub";
  const left = useMemo(() => (facets ? new Set(facets[level].map((x) => x.v)) : null), [facets, level]);
  const list = level === "type" ? inside.map((x) => ({ v: x.v, name: x.l, img: x.img })) : shelfOrder(shelves).map((x) => ({ v: x.v, name: names.valueName("sub", x.v), img: x.img }));
  const tiles = list
    .filter((x) => x.name && (!left || left.has(x.v) || filters[level].includes(x.v)))
    .map((x) => {
      const selected = filters[level].includes(x.v);
      const next = level === "type" ? { ...filters, type: type === x.v ? [] : [x.v], attrs: {} } : { ...filters, sub: sub === x.v ? [] : [x.v], type: [], attrs: {} };
      return { slug: x.v, name: x.name, img: x.img, selected, to: hrefWith(next) };
    });

  if (!isPending && categories && !category) return <NotFound />;
  const count = counts ? (counts.get(slug) ?? 0) : undefined;
  const art = category ? categoryArt(category.icon) : undefined;
  const hidden: Group[] = [...(sub ? (["sub"] as const) : []), ...(type ? (["type"] as const) : [])];
  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, ...steps.map((x, i) => (i < steps.length - 1 ? { to: x.to, label: x.label } : { label: x.label })), ...(steps.length === 0 ? [{ label: t("cat.fallback") }] : [])]} />
        <div className="page-title">
          {art && <img src={art} alt="" width={72} height={72} />}
          <div>
            <h1>{title ?? " "}</h1>
            {count != null && !sub && !type && <p className="page-sub num">{t("count.active", { n: num(count) })}</p>}
          </div>
        </div>
        <ShelfRow key={level} tiles={tiles} label={t(level === "type" ? "b.group.type" : "b.group.sub")} />
      </header>
      {isMarket && !sub && (
        <div style={{ marginInline: "calc(var(--gutter) * -1)" }}>
          <DealRow id="market-catalogs" title={t("market.catalogs")} deals={feed.data?.filter((c) => c.category === slug)} />
        </div>
      )}
      {COMPARED_SHELVES.includes(slug) && !type && <CompareShelf shelf={slug} sub={sub} />}
      <Browse
        key={slug}
        shelf={shelf}
        hidden={hidden}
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
      />
    </div>
  );
}
