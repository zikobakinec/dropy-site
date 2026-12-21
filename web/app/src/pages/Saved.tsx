import { Link, useSearchParams } from "react-router";
import { useMemo } from "react";
import { useAccount } from "../components/Account";
import { Crumbs } from "../components/Crumbs";
import { DealCard } from "../components/DealCard";
import { FollowButton } from "../components/SaveButtons";
import { EmptyState, ErrorState, SkeletonGrid } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { useDealsByIds, useFeed, useStores } from "../data/queries";
import { isExpired } from "../lib/campaign";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";

export function SavedPage() {
  const paths = usePaths();
  const { t } = useT();
  usePageTitle(t("nav.saved"));
  const [params, setParams] = useSearchParams();
  const tab = params.get("bolme") === "magazalar" ? "stores" : "deals";
  const { favorites, follows, user, status, openLogin, syncError } = useAccount();
  const deals = useDealsByIds(favorites);
  const feed = useFeed();
  const stores = useStores();

  const { active, ended } = useMemo(() => {
    const list = deals.data ?? [];
    return { active: list.filter((c) => !isExpired(c)), ended: list.filter((c) => isExpired(c)) };
  }, [deals.data]);
  const counts = useMemo(() => {
    const m = new Map<string, number>();
    for (const c of feed.data ?? []) m.set(c.storeSlug, (m.get(c.storeSlug) ?? 0) + 1);
    return m;
  }, [feed.data]);
  const followed = (stores.data ?? []).filter((s) => follows.includes(s.slug));

  const setTab = (t: "deals" | "stores") => setParams(t === "stores" ? { bolme: "magazalar" } : {}, { replace: true });

  return (
    <div className="shell">
      <header className="page-head" style={{ paddingBottom: 0 }}>
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { label: t("nav.saved") }]} />
        <div className="page-title">
          <h1>{t("nav.saved")}</h1>
        </div>
        <div className="saved-tabs" role="tablist" aria-label={t("saved.sections")}>
          <button type="button" role="tab" aria-selected={tab === "deals"} className={tab === "deals" ? "chip on" : "chip"} onClick={() => setTab("deals")}>
            {t("saved.deals")} <span className="num">{favorites.length}</span>
          </button>
          <button type="button" role="tab" aria-selected={tab === "stores"} className={tab === "stores" ? "chip on" : "chip"} onClick={() => setTab("stores")}>
            {t("saved.stores")} <span className="num">{follows.length}</span>
          </button>
        </div>
      </header>

      {syncError && (
        <div className="notice warn" role="alert">
          <p>{t("saved.syncError")}</p>
        </div>
      )}
      {!user && status !== "restoring" && (favorites.length > 0 || follows.length > 0) && (
        <div className="notice">
          <p>{t("saved.localNote")}</p>
          <button type="button" className="btn btn-dark" onClick={() => openLogin()}>
            {t("auth.signIn")}
          </button>
        </div>
      )}

      {tab === "deals" ? (
        favorites.length === 0 ? (
          <EmptyState
            art="new"
            title={t("saved.emptyTitle")}
            text={t("saved.emptyText")}
            action={
              <>
                <Link className="btn btn-dark" to={paths.search()}>
                  {t("saved.browse")}
                </Link>
                {!user && (
                  <button type="button" className="text-btn" onClick={() => openLogin(t("saved.loginReason"))}>
                    {t("saved.haveInApp")}
                  </button>
                )}
              </>
            }
          />
        ) : deals.isError ? (
          <ErrorState onRetry={() => deals.refetch()} />
        ) : !deals.data ? (
          <SkeletonGrid count={Math.min(8, favorites.length)} />
        ) : (
          <>
            {active.length > 0 && (
              <section aria-labelledby="saved-active" className="section" style={{ paddingTop: 0 }}>
                <div className="section-head">
                  <h2 id="saved-active">{t("saved.active", { n: active.length })}</h2>
                </div>
                <ul className="deal-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {active.map((d) => (
                    <li key={d.id}>
                      <DealCard deal={d} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {ended.length > 0 && (
              <section aria-labelledby="saved-ended" className="section expired">
                <div className="section-head">
                  <div>
                    <h2 id="saved-ended">{t("saved.ended", { n: ended.length })}</h2>
                    <p>{t("saved.endedText")}</p>
                  </div>
                </div>
                <ul className="deal-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
                  {ended.map((d) => (
                    <li key={d.id}>
                      <DealCard deal={d} />
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )
      ) : follows.length === 0 ? (
        <EmptyState
          art="stores"
          title={t("saved.noFollowsTitle")}
          text={t("saved.noFollowsText")}
          action={
            <Link className="btn btn-dark" to={paths.stores}>
              {t("saved.browseStores")}
            </Link>
          }
        />
      ) : (
        <ul className="store-cards">
          {(followed.length ? followed : follows.map((slug) => ({ slug, name: slug, logoUrl: undefined }))).map((s) => (
            <li key={s.slug} style={{ display: "flex", gap: ".5rem", alignItems: "center" }}>
              <Link className="store-card" to={paths.store(s.slug)} style={{ flex: 1 }}>
                <StoreLogo name={s.name} url={s.logoUrl} size={44} />
                <span>
                  <b>{s.name}</b>
                  <small className="num">{counts.get(s.slug) ? t("count.active", { n: counts.get(s.slug)! }) : t("count.noDeals")}</small>
                </span>
              </Link>
              <FollowButton storeSlug={s.slug} storeName={s.name} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
