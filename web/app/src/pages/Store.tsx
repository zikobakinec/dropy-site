import { ExternalLink } from "lucide-react";
import { Link, useParams } from "react-router";
import { Browse, useShelf } from "../components/Browse";
import { Crumbs } from "../components/Crumbs";
import { EmptyState, ErrorState } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { FollowButton } from "../components/SaveButtons";
import { useBrowse } from "../data/browse-queries";
import { useStore } from "../data/queries";
import { NO_FILTERS } from "../lib/browse";
import { usePaths, useT } from "../i18n";
import { usePageTitle } from "../lib/use-page-title";
import { usage, useSeen } from "../lib/usage";
import { withUtm } from "../lib/utm";

export function StorePage() {
  const { slug = "" } = useParams();
  const store = useStore(slug);
  const shelf = useShelf({ fixed: { store: slug } });
  // How much the store has in all, whatever is chosen below: the same request as the unfiltered list.
  const all = useBrowse({ filters: { ...NO_FILTERS, store: [slug] }, sort: "best" });
  const paths = usePaths();
  const { t, num } = useT();
  usePageTitle(store.data ? t("page.dealsOf", { name: store.data.name }) : null);

  useSeen("storePage", store.data?.id);
  if (store.isError) return <div className="shell"><ErrorState title={t("store.openError")} onRetry={() => store.refetch()} /></div>;
  if (!store.isPending && !store.data)
    return (
      <div className="shell">
        <EmptyState art="stores" title={t("store.notFound")} action={<Link className="btn btn-dark" to={paths.stores}>{t("band.all")}</Link>} />
      </div>
    );
  const s = store.data;
  const count = all.state === "ready" ? all.total : null;
  return (
    <div className="shell">
      <div className="page-head" style={{ paddingBottom: 0 }}>
        <Crumbs items={[{ to: paths.home, label: t("nav.home") }, { to: paths.stores, label: t("nav.stores") }, { label: s?.name ?? t("store.fallback") }]} />
      </div>
      <section className="store-hero" aria-labelledby="store-name">
        <div className="banner" />
        <div className="inner">
          {s ? <StoreLogo name={s.name} url={s.logoUrl} size={96} /> : <span className="skel" style={{ width: 96, height: 96, borderRadius: "50%" }} />}
          <div>
            <h1 id="store-name">{s?.name ?? " "}</h1>
            <p className="num">
              {count != null ? t("count.active", { n: num(count) }) : t("store.loading")}
              {s?.onlineOnly ? t("store.online") : s?.address ? `, ${s.address}` : ""}
            </p>
          </div>
          <div className="actions">
            {s && <FollowButton storeSlug={s.slug} storeName={s.name} onDark />}
            {s?.websiteUrl && (
              <a className="btn btn-soft" href={withUtm(s.websiteUrl, s.slug)} target="_blank" rel="noopener nofollow" onClick={() => usage.toStore()}>
                {t("store.site")}
                <ExternalLink aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>
      {s?.description && <p className="page-sub" style={{ marginTop: "1rem", maxWidth: "62ch" }}>{s.description}</p>}
      <div style={{ height: "1.75rem" }} />
      <Browse
        key={slug}
        shelf={shelf}
        empty={<EmptyState art="stores" title={t("store.emptyTitle")} text={t("store.emptyText")} />}
      />
    </div>
  );
}
