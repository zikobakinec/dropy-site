import { useState } from "react";
import { Link, useSearchParams } from "react-router";
import { OfferRow } from "../components/Compare";
import { Crumbs } from "../components/Crumbs";
import { EmptyState, ErrorState } from "../components/States";
import { useMissingPriceStores, usePriceCompare } from "../data/compare-queries";
import { usePaths, useT } from "../i18n";
import { checkedText } from "../lib/compare-view";
import { shortLabels } from "../lib/device-compare";
import { formatPrice } from "../lib/format-price";
import { thumbUrl } from "../lib/image-url";
import { cheapestBuyable, isOldPrice, priceSpread, type PhoneOffer } from "../lib/phone-compare";
import { usePageTitle } from "../lib/use-page-title";

/**
 * «Harada ucuzdur»: one product at every store, cheapest first (the app's
 * harada-ucuzdur.tsx). A phone: q = the text it was found by, v = the version
 * to start on. Anything else: k = its key.
 */
export function PriceComparePage() {
  const [params] = useSearchParams();
  const q = params.get("q");
  const k = params.get("k");
  // Another product's address starts afresh: its versions and choices are its own.
  return <OneProduct key={k ?? q ?? ""} q={q} k={k} start={k ?? params.get("v")} />;
}

function OneProduct({ q, k, start }: { q: string | null; k: string | null; start: string | null }) {
  const paths = usePaths();
  const { t, lang } = useT();
  const compare = usePriceCompare({ text: q, productKey: k });
  const { data } = compare;
  const { data: missing } = useMissingPriceStores();
  const [picked, setPicked] = useState(start);
  const [onlyInStock, setOnlyInStock] = useState(false);
  const variant = data?.variants.find((x) => x.key === picked) ?? data?.variants.find((x) => x.key === data.defaultKey);
  usePageTitle(data ? `${data.model}: ${t("compare.title")}` : t("compare.title"));
  const crumbs = [{ to: paths.home, label: t("nav.home") }, { to: paths.compareList(), label: t("compare.title") }];

  if (!data || !variant)
    return (
      <div className="shell">
        <header className="page-head">
          <Crumbs items={crumbs} />
        </header>
        {compare.isError ? (
          <ErrorState title={t("state.compareError")} onRetry={() => compare.refetch()} />
        ) : compare.isPending && compare.isFetching ? (
          <div className="compare-page" aria-busy="true">
            <div className="skel" style={{ height: 320, borderRadius: 22 }} />
            <div style={{ display: "grid", gap: 12, alignContent: "start" }}>
              {Array.from({ length: 5 }, (_, i) => (
                <div key={i} className="skel" style={{ height: 68, borderRadius: 14 }} />
              ))}
            </div>
          </div>
        ) : (
          <EmptyState
            title={t("product.notFoundTitle")}
            text={t("compare.notFound")}
            action={
              <Link className="btn btn-dark" to={paths.compareList()}>
                {t("compare.openList")}
              </Link>
            }
          />
        )}
      </div>
    );

  const now = Date.now();
  const best = cheapestBuyable(variant, now);
  const spread = priceSpread(variant);
  const image = variant.offers.find((o) => o.imageUrl)?.imageUrl;
  const phone = data.kind === "phone";
  const chips = phone ? new Map(data.variants.map((x) => [x.key, x.label])) : shortLabels(data.variants);
  const many = data.variants.length > 1;

  const section = (title: string, offers: PhoneOffer[], sub?: string, muted = false) =>
    offers.length > 0 && (
      <section className="offers-section">
        <h2>{title}</h2>
        {sub && <p className="fine">{sub}</p>}
        <div className="offers boxed">
          {offers.map((o) => (
            <OfferRow key={o.domain} offer={o} badge={o === best ? t("compare.cheapestBadge") : undefined} note={checkedText(o, lang, now)} muted={muted || isOldPrice(o, now)} oldPrice />
          ))}
        </div>
      </section>
    );
  const inStock = variant.offers.filter((o) => o.inStock === true);
  const unknown = variant.offers.filter((o) => o.inStock == null);
  const out = variant.offers.filter((o) => o.inStock === false);

  return (
    <div className="shell">
      <header className="page-head" style={{ paddingBottom: 0 }}>
        <Crumbs items={[...crumbs, { label: data.model }]} />
      </header>
      <div className="compare-page">
        <div className="compare-side">
          <div className="compare-photo large">{image && <img src={thumbUrl(image, "wide")} alt={data.model} width={600} height={600} />}</div>
          <h1>{data.model}</h1>
          {variant.label && (!many || chips.get(variant.key) !== variant.label) && <p className="muted">{variant.label}</p>}
          {many && (
            <div className="chip-set" role="group" aria-label={t(phone ? "compare.storage" : "compare.version")}>
              {data.variants.map((x) => (
                <button key={x.key} type="button" className="chip" aria-pressed={x.key === variant.key} onClick={() => setPicked(x.key)}>
                  {chips.get(x.key)}
                </button>
              ))}
            </div>
          )}
          <div className="compare-figures">
            {best && (
              <div className="figure best">
                <span>{t("compare.cheapestAt", { store: best.store })}</span>
                <b className="num">{formatPrice(best.price)}</b>
              </div>
            )}
            {spread > 0 && (
              <div className="figure">
                <span>{t("compare.spread")}</span>
                <b className="num">{formatPrice(spread)}</b>
              </div>
            )}
          </div>
        </div>
        <div className="compare-offers">
          {inStock.length > 0 && inStock.length < variant.offers.length && (
            <button type="button" className="chip" aria-pressed={onlyInStock} onClick={() => setOnlyInStock((x) => !x)}>
              {t("compare.onlyInStock")}
            </button>
          )}
          {section(t("compare.sectionInStock", { count: inStock.length }), inStock)}
          {!onlyInStock && section(t("compare.sectionUnknown", { count: unknown.length }), unknown, t("compare.sectionUnknownSub"))}
          {!onlyInStock && section(t("compare.sectionOut", { count: out.length }), out, undefined, true)}
          <p className="fine">{t(data.kind === "goods" ? "compare.footerGoods" : "compare.footer")}</p>
          {/* Those stores' phones and tablets are read one by one; the rest of their goods only through their deals. */}
          {data.kind !== "goods" && !!missing?.length && <p className="fine">{t("compare.missingStores", { stores: missing.join(", ") })}</p>}
        </div>
      </div>
    </div>
  );
}
