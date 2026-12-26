import { Search, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { CompareTile } from "../components/Compare";
import { Crumbs } from "../components/Crumbs";
import { LoadMore } from "../components/LoadMore";
import { EmptyState, ErrorState, SkeletonGrid } from "../components/States";
import { useCompareList } from "../data/compare-queries";
import { useCategories, useSubcategories } from "../data/queries";
import { usePaths, useT } from "../i18n";
import { COMPARED_SHELVES } from "../lib/compare-list";
import { useDebounced } from "../lib/use-debounced";
import { usePageTitle } from "../lib/use-page-title";

const PAGE = 24;

/**
 * «Harada ucuzdur»: every product at least two stores sell now, by name or by
 * shelf, each with its lowest price (the app's muqayise.tsx). q, shelf and
 * sub live in the address, so a list can be shared.
 */
export function CompareListPage() {
  const [params, setParams] = useSearchParams();
  const paths = usePaths();
  const { t, num } = useT();
  usePageTitle(t("compare.title"));
  const { data: categories } = useCategories();
  const { data: subcategories } = useSubcategories();
  const shelf = params.get("shelf");
  const sub = params.get("sub");
  const asked = params.get("q") ?? "";
  const subName = sub ? subcategories?.find((s) => s.slug === sub)?.name : undefined;

  const [text, setText] = useState(asked);
  const typed = useDebounced(text.trim(), 300);
  useEffect(() => {
    if (typed === asked) return;
    setParams(
      (cur) => {
        const next = new URLSearchParams(cur);
        if (typed) next.set("q", typed);
        else next.delete("q");
        return next;
      },
      { replace: true, preventScrollReset: true },
    );
    // Only what is typed is written to the address, not the other way round.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [typed]);

  const list = useCompareList({ shelf, sub, text: asked, pageSize: PAGE });
  const items = list.data?.pages.flat();
  const total = items?.[0]?.total ?? 0;
  const choose = (next: { shelf?: string | null; sub?: string | null }) => {
    const p = new URLSearchParams();
    if (asked) p.set("q", asked);
    if (next.shelf) p.set("shelf", next.shelf);
    if (next.sub) p.set("sub", next.sub);
    setParams(p, { replace: true, preventScrollReset: true });
  };

  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { label: t("compare.title") }]} />
        <div className="page-title">
          <div>
            <h1>{t("compare.title")}</h1>
            <p className="page-sub">{t("compare.shelfNote")}</p>
          </div>
        </div>
        <div className="dir-tools">
          <div className="search-field">
            <Search aria-hidden="true" />
            <input type="search" value={text} onChange={(e) => setText(e.target.value)} placeholder={t("compare.listSearch")} aria-label={t("compare.listSearch")} autoComplete="off" enterKeyHint="search" />
          </div>
        </div>
        <div className="sub-chips" role="group" aria-label={t("nav.categories")}>
          <button type="button" aria-pressed={!shelf} className="chip" onClick={() => choose({})}>
            {t("compare.listAll")}
          </button>
          {COMPARED_SHELVES.flatMap((slug) => {
            const name = categories?.find((c) => c.slug === slug)?.name;
            return name
              ? [
                  <button key={slug} type="button" aria-pressed={shelf === slug && !sub} className="chip" onClick={() => choose({ shelf: slug })}>
                    {name}
                  </button>,
                ]
              : [];
          })}
          {subName && (
            <button type="button" aria-pressed className="chip" onClick={() => choose({ shelf })}>
              {subName}
              <X aria-hidden="true" />
            </button>
          )}
        </div>
      </header>
      {list.isError && !items ? (
        <ErrorState title={t("state.compareError")} onRetry={() => void list.refetch()} compact />
      ) : !items ? (
        <SkeletonGrid count={12} />
      ) : items.length === 0 ? (
        <EmptyState
          title={t("compare.listEmptyTitle")}
          text={t("compare.listEmptyBody")}
          action={
            asked ? (
              <Link className="btn btn-dark" to={paths.search(asked)}>
                {t("compare.searchDeals")}
              </Link>
            ) : undefined
          }
        />
      ) : (
        <>
          <p className="result-count compare-count">{t("compare.productCount", { count: num(total) })}</p>
          <ul className="deal-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
            {items.map((p) => (
              <li key={p.key}>
                <CompareTile product={p} />
              </li>
            ))}
          </ul>
          {list.hasNextPage && <LoadMore busy={list.isFetchingNextPage} onMore={() => void list.fetchNextPage()} />}
        </>
      )}
    </div>
  );
}
