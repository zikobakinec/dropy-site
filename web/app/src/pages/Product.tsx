import { useQueryClient } from "@tanstack/react-query";
import { ExternalLink } from "lucide-react";
import { useMemo } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { OtherStores } from "../components/Compare";
import { Crumbs } from "../components/Crumbs";
import { Gallery } from "../components/Gallery";
import { EmptyState, ErrorState } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { useOfferPage } from "../data/compare-queries";
import type { MarketItem } from "../data/market";
import { useCategories, useDeal, useMarketItem, useStores } from "../data/queries";
import { usePaths, useT } from "../i18n";
import { formatDate, timeLeft } from "../lib/campaign";
import { dealIdOf } from "../lib/compare-view";
import { formatPrice } from "../lib/format-price";
import { usage } from "../lib/usage";
import { usePageTitle } from "../lib/use-page-title";
import { withUtm } from "../lib/utm";

/** The item of a card the visitor has just clicked: its page then opens at once. */
function useSeenMarketItem(id: string | null): MarketItem | undefined {
  const qc = useQueryClient();
  return useMemo(() => {
    if (!id) return undefined;
    for (const root of ["market-browse", "market-search"])
      for (const [, data] of qc.getQueriesData<{ pages: MarketItem[][] }>({ queryKey: [root] }))
        for (const page of data?.pages ?? []) {
          const hit = page.find((it) => it.id === id);
          if (hit) return hit;
        }
    return undefined;
  }, [qc, id]);
}

/**
 * A market's catalog product, or a store's product from the price lists (the
 * app's mehsul.tsx): the photo, the price and its last day, the same product
 * at other stores and the way to the leaflet. u = "deal:<id>" or the
 * product's address. One that is a deal of its own opens as that deal.
 */
export function ProductPage() {
  const [params] = useSearchParams();
  const u = params.get("u");
  return <Product key={u} u={u} />;
}

function Product({ u }: { u: string | null }) {
  const paths = usePaths();
  const { t, lang } = useT();
  const id = dealIdOf(u);
  const seen = useSeenMarketItem(id);
  // A catalog product is no deal: asked only when it is not known to be one.
  const deal = useDeal(id && !seen ? id : "");
  const page = useOfferPage(seen ? null : u);
  const offer = page.data ?? undefined;
  const { data: stores } = useStores();
  const { data: categories } = useCategories();
  const store = stores?.find((s) => (seen ? s.id === seen.storeId : s.slug === offer?.storeSlug || s.name === offer?.storeName));
  const found = useMarketItem(seen || !id || deal.data !== null ? null : id, store?.id, offer?.title).data;
  const item = seen ?? found ?? undefined;
  const title = item?.title ?? offer?.title;
  usePageTitle(title ?? null);

  if (deal.data) return <Navigate to={paths.deal(deal.data.id)} replace />;
  const loading = !seen && (page.isLoading || (!!id && deal.isLoading));
  if (loading)
    return (
      <div className="shell">
        <div className="deal-page" aria-busy="true">
          <div className="skel" style={{ aspectRatio: "1", borderRadius: 22 }} />
          <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
            <div className="skel" style={{ height: 40, width: "85%" }} />
            <div className="skel" style={{ height: 90, borderRadius: 22 }} />
          </div>
        </div>
      </div>
    );
  if (!title && (page.isError || deal.isError))
    return (
      <div className="shell">
        <ErrorState
          title={t("deal.openError")}
          onRetry={() => {
            if (page.isError) void page.refetch();
            if (deal.isError) void deal.refetch();
          }}
        />
      </div>
    );
  if (!title)
    return (
      <div className="shell">
        <EmptyState
          art="ending"
          title={t("product.notFoundTitle")}
          text={t("product.notFoundBody")}
          action={
            <Link className="btn btn-dark" to={paths.compareList()}>
              {t("compare.openList")}
            </Link>
          }
        />
      </div>
    );

  const price = item?.price ?? formatPrice(offer?.price);
  const oldPrice = item?.oldPrice ?? (offer?.oldPrice != null && offer.oldPrice > offer.price ? formatPrice(offer.oldPrice) : undefined);
  const photos = offer?.imageUrls?.length ? offer.imageUrls : [item?.imageUrl ?? offer?.imageUrl].filter((x): x is string => !!x);
  const storeName = store?.name ?? offer?.storeName;
  const pct = item?.discountPct;
  const market = item ? categories?.find((c) => c.slug === "market") : undefined;
  const left = item ? timeLeft({ endsAt: item.endsAt, endDateEstimated: false }, Date.now(), lang) : null;
  const link = item ? item.sourceUrl : id ? undefined : offer?.url;
  // A leaflet is opened at its page; a product's own address gets the store's tags.
  const leaflet = !!item?.catalogPage;

  return (
    <div className="shell">
      <div className="page-head" style={{ paddingBottom: 0 }}>
        <Crumbs
          items={[
            { to: paths.home, label: t("nav.home") },
            market ? { to: paths.category("market"), label: market.name } : { to: paths.compareList(), label: t("compare.title") },
            ...(store ? [{ to: paths.store(store.slug), label: store.name }] : []),
            { label: title },
          ]}
        />
      </div>
      <article className={leaflet ? "deal-page leaflet" : "deal-page"}>
        <Gallery title={title} photos={photos} tag={pct ? <span className="tag">-{pct}%</span> : undefined} />
        <div className="deal-info">
          {storeName && (
            <div className="store-line">
              <StoreLogo name={storeName} url={store?.logoUrl ?? offer?.storeLogoUrl ?? undefined} size={44} />
              {store ? <Link to={paths.store(store.slug)}>{store.name}</Link> : <b>{storeName}</b>}
            </div>
          )}
          <h1>{title}</h1>
          <div className="price-block">
            {price ? <b className="num">{price}</b> : item?.rangeLabel ? <span className="label">{item.rangeLabel}</span> : null}
            {oldPrice && oldPrice !== price && <s className="num">{oldPrice}</s>}
            {price && pct && <span className="save num">-{pct}%</span>}
          </div>
          <dl className="facts">
            {item && (
              <>
                <dt>{t("deal.ends")}</dt>
                <dd>{`${formatDate(item.endsAt, lang)}${left ? `, ${left}` : ""}`}</dd>
              </>
            )}
            {!item && offer?.inStock != null && (
              <>
                <dt>{t("product.stock")}</dt>
                <dd>{t(offer.inStock ? "compare.inStock" : "product.outOfStock")}</dd>
              </>
            )}
            {item?.conditions && (
              <>
                <dt>{t("product.conditions")}</dt>
                <dd>{item.conditions}</dd>
              </>
            )}
          </dl>
          {link && (
            <div className="cta-row">
              <a className="btn btn-primary btn-lg" href={leaflet ? link : withUtm(link, store?.slug ?? "qiymet-muqayisesi")} target="_blank" rel="noopener nofollow" onClick={() => usage.toStore()}>
                {t(leaflet ? "market.viewCatalogShort" : "deal.goStore")}
                <ExternalLink aria-hidden="true" />
              </a>
            </div>
          )}
          <p className="fine">{!item && !id && offer ? t("product.checked", { date: formatDate(offer.checkedAt, lang) }) : t("deal.fine")}</p>
          {id && <OtherStores title={title} priceValue={item?.priceValue ?? offer?.price} storeName={storeName} campaignId={id} />}
          {offer?.details && (
            <section className="desc" aria-labelledby="product-desc">
              <h2 id="product-desc">{t("deal.desc")}</h2>
              <p>{offer.details}</p>
            </section>
          )}
        </div>
      </article>
    </div>
  );
}
