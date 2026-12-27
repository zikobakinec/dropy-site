import { useMemo } from "react";
import { Link, useSearchParams } from "react-router";
import { Browse, useShelf } from "../components/Browse";
import { SearchCompare } from "../components/Compare";
import { Crumbs } from "../components/Crumbs";
import { EmptyState } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { usePopularSearches } from "../data/browse-queries";
import { useSearchCompare } from "../data/compare-queries";
import { useStores } from "../data/queries";
import { mostlyPhones } from "../lib/browse";
import { matchStoresByName } from "../lib/search-match";
import { usePaths, useT, type Key } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";

export function SearchPage() {
  const [params] = useSearchParams();
  const q = (params.get("q") ?? "").trim();
  const shelf = useShelf({ query: q });
  const { browse, sort } = shelf;
  const found = useSearchCompare(q);
  const compare = found?.kind === "list" && mostlyPhones(browse.facets, browse.total) ? null : found;
  const { data: storeList } = useStores();
  const popular = usePopularSearches().data ?? [];
  const paths = usePaths();
  const { t } = useT();
  usePageTitle(q ? t("search.title", { q }) : t("search.all"));

  // Stores whose name is being typed: one tap to their own page.
  const stores = useMemo(() => (q && storeList ? matchStoresByName(storeList, q, 6) : []), [storeList, q]);
  // The products of several stores answer the words by themselves.
  const answered = q && compare && browse.state === "ready" && browse.total === 0;

  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { label: q ? t("search.crumb") : t("search.all") }]} />
        <div className="page-title">
          <h1>{q ? `«${q}»` : sort !== "best" ? t(`b.sort.${sort}` as Key) : t("search.all")}</h1>
        </div>
        {stores.length > 0 && (
          <div className="sub-chips" role="group" aria-label={t("search.matchingStores")}>
            {stores.map((s) => (
              <Link key={s.slug} className="store-pill" to={paths.store(s.slug)}>
                <StoreLogo name={s.name} url={s.logoUrl} size={30} />
                {s.name}
              </Link>
            ))}
          </div>
        )}
      </header>
      {q && compare && <SearchCompare q={q} found={compare} />}
      {!answered && (
        <Browse
          key={q}
          shelf={shelf}
          kinds={!!q}
          notice={
            browse.total === 0 ? null : browse.corrected ? (
              <p className="browse-note">
                {t("search.didYouMean")}{" "}
                <Link className="link" to={paths.search(browse.corrected)} replace>
                  {browse.corrected}
                </Link>
                ?
              </p>
            ) : browse.near ? (
              <p className="browse-note">{t("search.near")}</p>
            ) : null
          }
          empty={
            <EmptyState
              art="new"
              title={q ? t("search.noneQ", { q }) : t("search.none")}
              text={q ? t("search.noneText") : undefined}
              action={
                <>
                  {q && popular.length > 0 && (
                    <div className="empty-words">
                      <span>{t("suggest.popular")}</span>
                      {popular.map((w) => (
                        <Link key={w} className="chip" to={paths.search(w)}>
                          {w}
                        </Link>
                      ))}
                    </div>
                  )}
                  <Link className="btn btn-dark" to={paths.home}>
                    {t("search.browseCats")}
                  </Link>
                </>
              }
            />
          }
        />
      )}
    </div>
  );
}
