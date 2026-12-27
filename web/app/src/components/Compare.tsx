// «Harada ucuzdur» on the site: the same product at other stores. The tiles
// and rows of the category and search pages, and the deal page's block. The
// full list of one product's stores: pages/PriceCompare.tsx.
import { ArrowRight, ChevronRight, ExternalLink, ImageOff, TrendingDown } from "lucide-react";
import { memo, useState, type ReactNode } from "react";
import { Link } from "react-router";
import { oneProduct, useCompareList, usePriceCompare, useSearchCompare, useSimilarProducts } from "../data/compare-queries";
import { usePaths, useT } from "../i18n";
import type { ComparedProduct } from "../lib/compare-list";
import { offerTarget, untilDate } from "../lib/compare-view";
import { isDeviceDeal } from "../lib/device-compare";
import { formatPrice } from "../lib/format-price";
import { thumbUrl } from "../lib/image-url";
import { bareHost, phoneQuery, storageInText, type PhoneOffer, type PriceComparison, type PriceVariant } from "../lib/phone-compare";
import { usage } from "../lib/usage";
import { RowArrows, RowTrack, useRow } from "./Carousel";
import { StoreLogo } from "./StoreLogo";

const price = (n: number) => formatPrice(n) ?? "";

/** A store's price as a link: a deal and a market's product stay on the site, any other opens the store. */
function OfferLink({ offer, className, children }: { offer: { url: string; category?: string }; className: string; children: ReactNode }) {
  const paths = usePaths();
  const target = offerTarget(offer);
  if ("href" in target)
    return (
      <a className={className} href={target.href} target="_blank" rel="noopener nofollow" onClick={() => usage.toStore()}>
        {children}
        <ExternalLink className="go" aria-hidden="true" />
      </a>
    );
  return (
    <Link className={className} to={"deal" in target ? paths.deal(target.deal) : paths.product(target.product)}>
      {children}
      <ChevronRight className="go" aria-hidden="true" />
    </Link>
  );
}

/** One store's line: logo, name, what is known of the offer, its price. */
export function OfferRow({ offer, badge, note, good, muted, oldPrice }: { offer: PhoneOffer; badge?: string; note: string; good?: boolean; muted?: boolean; oldPrice?: boolean }) {
  return (
    <OfferLink offer={offer} className={muted ? "offer-row muted-row" : "offer-row"}>
      <StoreLogo name={offer.store} url={offer.logoUrl ?? undefined} size={40} />
      <span className="offer-text">
        <b>
          {offer.store}
          {badge && <span className="best">{badge}</span>}
        </b>
        <small className={good ? "good" : undefined}>{offer.color ? `${offer.color} · ${note}` : note}</small>
      </span>
      <span className="offer-price num">
        <b>{price(offer.price)}</b>
        {oldPrice && offer.oldPrice != null && <s>{price(offer.oldPrice)}</s>}
      </span>
    </OfferLink>
  );
}

export function useStoresLine() {
  const { t } = useT();
  return (p: ComparedProduct) => (p.difference > 0 ? t("compare.storesDiff", { count: p.stores, amount: price(p.difference) }) : t("compare.storeCount", { count: p.stores }));
}

/** One product of the list: its photo, the lowest price and who has it, and how many stores sell it. */
export const CompareTile = memo(function CompareTile({ product }: { product: ComparedProduct }) {
  const paths = usePaths();
  const line = useStoresLine();
  const name = [product.name, product.label].filter(Boolean).join(" · ");
  const [src, setSrc] = useState(() => thumbUrl(product.imageUrl ?? undefined, "card"));
  return (
    <article className="deal-card">
      <Link className="cover" to={paths.compare({ k: product.key })} aria-label={`${name}, ${line(product)}`} />
      <div className="deal-media">
        {src ? (
          <img src={src} alt="" loading="lazy" decoding="async" width={520} height={520} onError={() => setSrc((cur) => (cur && cur !== product.imageUrl ? (product.imageUrl ?? undefined) : undefined))} />
        ) : (
          <div className="noimg">
            <ImageOff aria-hidden="true" />
          </div>
        )}
      </div>
      <div className="deal-body">
        <div className="deal-store">
          <StoreLogo name={product.store} url={product.logoUrl ?? undefined} size={20} />
          <span>{product.store}</span>
        </div>
        <h3 className="deal-title">{name}</h3>
        <div className="deal-price">
          <b className="num">{price(product.low)}</b>
        </div>
        <div className="deal-foot">
          <div className="compare-line good">
            <TrendingDown aria-hidden="true" />
            {line(product)}
          </div>
        </div>
      </div>
    </article>
  );
});

function CompareTiles({ id, items, to }: { id: string; items: ComparedProduct[]; to: string }) {
  const row = useRow();
  const { t } = useT();
  return (
    <section className="section compare-shelf" aria-labelledby={id}>
      <div className="section-head">
        <div>
          <h2 id={id}>{t("compare.title")}</h2>
          <p>{t("compare.shelfNote")}</p>
        </div>
        <div className="section-tools">
          <Link className="link" to={to}>
            {t("row.seeAll")}
          </Link>
          <RowArrows row={row} label={t("compare.title")} />
        </div>
      </div>
      <RowTrack row={row}>
        {items.map((p) => (
          <CompareTile key={p.key} product={p} />
        ))}
      </RowTrack>
    </section>
  );
}

/** One line to a long list of its own, so that what was asked for starts on the first screen. */
function CompareLink({ items, to }: { items: ComparedProduct[]; to: string }) {
  const { t, num } = useT();
  return (
    <Link className="compare-link" to={to}>
      <span className="compare-link-photos" aria-hidden="true">
        {items.flatMap((p) => (p.imageUrl ? [p.imageUrl] : [])).slice(0, 3).map((url) => (
          <img key={url} src={thumbUrl(url, "logo")} alt="" width={48} height={48} loading="lazy" decoding="async" />
        ))}
      </span>
      <span className="compare-link-text">
        <b>{t("compare.title")}</b>
        <small>{t("compare.shelfNote")}</small>
      </span>
      <span className="compare-link-count num">{t("compare.productCount", { count: num(items[0]!.total) })}</span>
      <ChevronRight aria-hidden="true" />
    </Link>
  );
}

/** A category's way to the products several stores sell. Nothing when there are none. */
export function CompareShelf({ shelf, sub = null }: { shelf: string; sub?: string | null }) {
  const paths = usePaths();
  const items = useCompareList({ shelf, sub, pageSize: 12 }).data?.pages[0] ?? [];
  // One or two are no list; the deals' own cards tell of them.
  return items.length < 3 ? null : <CompareLink items={items} to={paths.compareList({ shelf, sub })} />;
}

/** Above the search results: the product the words name at every store, or the products several stores sell. */
export function SearchCompare({ q, found }: { q: string; found: NonNullable<ReturnType<typeof useSearchCompare>> }) {
  const paths = usePaths();
  if (found.kind === "one") return <CompareBlock q={q} {...found} />;
  if (found.items.length === 1) return <ProductBlock productKey={found.items[0]!.key} />;
  const to = paths.compareList({ q });
  // More than one row of them is a list of its own.
  return found.total > 5 ? <CompareLink items={found.items} to={to} /> : <CompareTiles key={q} id="compare-found" items={found.items} to={to} />;
}

/** The same block for one product by its key: the only one a search found. */
function ProductBlock({ productKey }: { productKey: string }) {
  const one = oneProduct(usePriceCompare({ productKey }).data);
  return one && <CompareBlock q="" {...one} />;
}

/** The full comparison's address: a phone by the text it was found by, anything else by its key. */
function useComparePath() {
  const paths = usePaths();
  return (data: PriceComparison, q: string, v: PriceVariant) => paths.compare(data.kind === "phone" ? { q, v: v.key } : { k: v.key });
}

function CompareBlock({ q, data, v, best }: { q: string; data: PriceComparison; v: PriceVariant; best: PhoneOffer }) {
  const { t } = useT();
  const pathTo = useComparePath();
  const image = v.offers.find((o) => o.imageUrl)?.imageUrl;
  const top = v.offers.filter((o) => o.inStock !== false).slice(0, 3);
  return (
    <section className="compare-block" aria-labelledby="compare-found">
      <div className="compare-block-head">
        <h2 id="compare-found">{t("compare.title")}</h2>
        <span className="chip">{t("compare.storeCount", { count: v.offers.length })}</span>
      </div>
      <div className="compare-block-body">
        <div className="compare-what">
          <div className="compare-photo">{image && <img src={thumbUrl(image, "card")} alt="" width={260} height={260} />}</div>
          <div>
            <h3>{data.model}</h3>
            {v.label && <p className="muted">{v.label}</p>}
            <p className="muted small">{t("compare.cheapest")}</p>
            <b className="compare-best num">{price(best.price)}</b>
          </div>
        </div>
        <div>
          <div className="offers">
            {top.map((o) => (
              <OfferRow key={o.domain} offer={o} badge={o === best ? t("compare.cheapestBadge") : undefined} note={t(o.inStock ? "compare.inStock" : "compare.stockUnknown")} good={o.inStock === true} />
            ))}
          </div>
          <Link className="btn btn-dark btn-block" to={pathTo(data, q, v)}>
            {t("compare.compareAll", { count: v.offers.length })}
            <ArrowRight aria-hidden="true" />
          </Link>
        </div>
      </div>
    </section>
  );
}

type OtherStoresProps = {
  title: string;
  /** This deal's price, to say how much cheaper or dearer the others are. */
  priceValue?: number;
  /** The deal's page at its own store. */
  source?: string;
  storeName?: string;
  /** The deal's subcategory. */
  shelf?: string;
  /** Given for the deals of isComparedDeal(). */
  campaignId?: string;
};

/**
 * Deal page and market product: «Başqa mağazalarda» — the same phone (by its
 * title, which must name the storage) or any other product of the compared
 * shelves (campaignId, matched on our side) at the other stores. When no other
 * store has that very product: «Oxşar məhsullar». The app's OtherStoresCard.
 */
export function OtherStores({ title, priceValue, source, storeName, shelf, campaignId }: OtherStoresProps) {
  const { t, lang } = useT();
  const pathTo = useComparePath();
  const phone = storageInText(title) != null && phoneQuery(title) != null && !isDeviceDeal(shelf, title);
  const byTitle = usePriceCompare({ text: phone ? title : null });
  const exact = byTitle.data?.variants.find((x) => x.key === byTitle.data?.exactKey);
  // A memory card "Samsung EVO 128GB" looks like a phone too: no phone was found, so ask about the deal.
  const byDeal = usePriceCompare({ campaignId: phone && (byTitle.isPending || exact) ? null : campaignId });
  const data = exact ? byTitle.data : byDeal.data;
  const v = data?.variants.find((x) => x.key === data.exactKey);
  // Nobody else has this very product: the nearest ones, once that is known.
  const alike = campaignId && !exact && byDeal.data !== undefined ? <SimilarProducts dealId={campaignId} /> : null;
  if (!data || !v) return alike;
  const ownHost = bareHost(source);
  const own = (o: PhoneOffer) =>
    o.url === `deal:${campaignId}` ||
    (ownHost != null && (o.domain === ownHost || ownHost.endsWith(`.${o.domain}`))) ||
    o.store.toLocaleLowerCase("az") === storeName?.toLocaleLowerCase("az");
  const others = v.offers.filter((o) => !own(o) && o.inStock !== false).slice(0, 3);
  if (others.length === 0) return alike;

  const note = (o: PhoneOffer): { note: string; good?: boolean } => {
    const stock = o.until ? untilDate(o.until, lang) : t(o.inStock ? "compare.inStock" : "compare.stockUnknown").toLocaleLowerCase(lang);
    if (priceValue == null || !(priceValue > 0)) return { note: stock };
    const diff = Math.round((priceValue - o.price) * 100) / 100;
    // 0.50 ₼ is nothing on a phone and a lot on a yoghurt.
    const same = Math.min(1, priceValue * 0.01);
    if (diff >= same) return { note: `${t("compare.cheaperBy", { amount: price(diff) })} · ${stock}`, good: true };
    if (diff > -same) return { note: `${t("compare.samePrice")} · ${stock}` };
    return { note: `${t("compare.pricier", { amount: price(-diff) })} · ${stock}` };
  };

  return (
    <section className="offers-card" aria-labelledby="other-stores">
      <div className="offers-head">
        <h2 id="other-stores">{t("compare.otherStores")}</h2>
        <Link className="link" to={pathTo(data, title, v)} aria-label={t("compare.seeAll", { count: v.offers.length })}>
          {t("compare.listAll")} ({v.offers.length})
        </Link>
      </div>
      {/* A phone's name is the page's title; anything else was matched by us, so say to what. */}
      {data.kind !== "phone" && <p className="fine">{t("compare.sameProduct", { name: [data.model, v.label].filter(Boolean).join(" · ") })}</p>}
      <div className="offers">
        {others.map((o) => (
          <OfferRow key={o.domain} offer={o} {...note(o)} />
        ))}
      </div>
    </section>
  );
}

/**
 * «Oxşar məhsullar»: the nearest product at up to four other stores. Never
 * called the same product, so nothing here says "cheaper" or "dearer".
 */
function SimilarProducts({ dealId }: { dealId: string }) {
  const { t } = useT();
  const { data } = useSimilarProducts(dealId);
  if (!data?.length) return null;
  return (
    <section className="offers-card" aria-labelledby="alike">
      <div className="offers-head">
        <h2 id="alike">{t("compare.similar")}</h2>
      </div>
      <p className="fine">{t("compare.similarNote")}</p>
      <div className="offers">
        {data.map((p) => (
          <OfferLink key={p.url} offer={p} className="offer-row">
            <span className="offer-photo">{p.image_url && <img src={thumbUrl(p.image_url, "logo")} alt="" width={56} height={56} loading="lazy" />}</span>
            <span className="offer-text">
              <b className="two-lines">{p.title}</b>
              <small className="offer-store">
                <StoreLogo name={p.store_name} url={p.store_logo_url ?? undefined} size={18} />
                {p.store_name}
              </small>
            </span>
            <span className="offer-price num">
              <b>{price(Number(p.price_azn))}</b>
            </span>
          </OfferLink>
        ))}
      </div>
    </section>
  );
}
