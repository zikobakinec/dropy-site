import { ExternalLink } from "lucide-react";
import { Link, useParams } from "react-router";
import { Browse } from "../components/Browse";
import { Crumbs } from "../components/Crumbs";
import { EmptyState, ErrorState } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { FollowButton } from "../components/SaveButtons";
import { useStore, useStoreDeals } from "../data/queries";
import { paths } from "../lib/links";
import { usePageTitle } from "../lib/use-page-title";
import { withUtm } from "../lib/utm";

export function StorePage() {
  const { slug = "" } = useParams();
  const store = useStore(slug);
  const deals = useStoreDeals(store.data?.id);
  usePageTitle(store.data ? `${store.data.name} endirimləri` : null);

  if (store.isError) return <div className="shell"><ErrorState title="Mağazanı açmaq alınmadı" onRetry={() => store.refetch()} /></div>;
  if (!store.isPending && !store.data)
    return (
      <div className="shell">
        <EmptyState art="stores" title="Bu mağaza tapılmadı" action={<Link className="btn btn-dark" to={paths.stores}>Bütün mağazalar</Link>} />
      </div>
    );
  const s = store.data;
  const count = deals.data?.length;
  return (
    <div className="shell">
      <div className="page-head" style={{ paddingBottom: 0 }}>
        <Crumbs items={[{ to: paths.home, label: "Ana səhifə" }, { to: paths.stores, label: "Mağazalar" }, { label: s?.name ?? "Mağaza" }]} />
      </div>
      <section className="store-hero" aria-labelledby="store-name">
        <div className="banner" />
        <div className="inner">
          {s ? <StoreLogo name={s.name} url={s.logoUrl} size={96} /> : <span className="skel" style={{ width: 96, height: 96, borderRadius: "50%" }} />}
          <div>
            <h1 id="store-name">{s?.name ?? " "}</h1>
            <p className="num">
              {count != null ? `${count} aktiv endirim` : "Endirimlər yüklənir"}
              {s?.onlineOnly ? ", yalnız onlayn" : s?.address ? `, ${s.address}` : ""}
            </p>
          </div>
          <div className="actions">
            {s && <FollowButton storeSlug={s.slug} storeName={s.name} onDark />}
            {s?.websiteUrl && (
              <a className="btn btn-soft" href={withUtm(s.websiteUrl, s.slug)} target="_blank" rel="noopener nofollow">
                Mağazanın saytı
                <ExternalLink aria-hidden="true" />
              </a>
            )}
          </div>
        </div>
      </section>
      {s?.description && <p className="page-sub" style={{ marginTop: "1rem", maxWidth: "62ch" }}>{s.description}</p>}
      <div style={{ height: "1.75rem" }} />
      <Browse
        items={deals.data}
        isError={deals.isError}
        onRetry={() => deals.refetch()}
        fixed={{ store: slug }}
        empty={<EmptyState art="stores" title="Bu mağazanın hazırda aktiv endirimi yoxdur" text="Mağaza yeni endirim paylaşanda burada görünəcək." />}
      />
    </div>
  );
}
