import useEmblaCarousel from "embla-carousel-react";
import { Dialog } from "radix-ui";
import { ChevronLeft, ChevronRight, ExternalLink, Share2, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { Crumbs } from "../components/Crumbs";
import { DealRow } from "../components/DealRow";
import { DiscountTag } from "../components/DealCard";
import { EmptyState, ErrorState } from "../components/States";
import { StoreLogo } from "../components/StoreLogo";
import { FollowButton, SaveButton } from "../components/SaveButtons";
import { useCategories, useDeal, useFeed, useSubcategories } from "../data/queries";
import { discountPercent, endingSoon, formatDate, isExpired, timeLeft, type Campaign } from "../lib/campaign";
import { thumbUrl } from "../lib/image-url";
import { usePaths, useT } from "../i18n";
import { pickAcrossStores } from "../lib/store-diversity";
import { usePageTitle } from "../lib/use-page-title";
import { shareUrl } from "../lib/links";
import { usage, useSeen } from "../lib/usage";
import { withUtm } from "../lib/utm";

function siteLabel(url: string): string {
  return url.trim().replace(/^https?:\/\//i, "").replace(/^www\./i, "").replace(/[/?#].*$/, "");
}

function Gallery({ deal }: { deal: Campaign }) {
  const photos = useMemo(() => {
    const list = deal.imageUrls?.length ? deal.imageUrls : deal.imageUrl ? [deal.imageUrl] : [];
    return [...new Set(list)];
  }, [deal.imageUrls, deal.imageUrl]);
  const [ref, api] = useEmblaCarousel({ loop: false });
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);
  const { t } = useT();
  const onSelect = useCallback(() => api && setIndex(api.selectedScrollSnap()), [api]);
  useEffect(() => {
    if (!api) return;
    api.on("select", onSelect);
    return () => void api.off("select", onSelect);
  }, [api, onSelect]);

  return (
    <div className="gallery">
      <div className="gallery-main">
        <DiscountTag deal={deal} />
        {photos.length === 0 ? (
          <div className="noimg" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "var(--muted)" }}>
            <span className="muted">{t("deal.noPhoto")}</span>
          </div>
        ) : (
          <div className="embla-vp" ref={ref}>
            <div className="embla-track">
              {photos.map((p, i) => (
                <div className="embla-slide" key={p}>
                  <img
                    src={thumbUrl(p, "full")}
                    alt={i === 0 ? deal.title : t("deal.photoOf", { title: deal.title, n: i + 1 })}
                    width={1200}
                    height={1200}
                    loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : "auto"}
                    onClick={() => setZoom(p)}
                    onError={(e) => {
                      if (e.currentTarget.src !== p) e.currentTarget.src = p;
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
        {photos.length > 1 && (
          <>
            <button type="button" className="icon-btn gallery-nav prev" onClick={() => api?.scrollPrev()} disabled={index === 0} aria-label={t("deal.prevPhoto")}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn gallery-nav next" onClick={() => api?.scrollNext()} disabled={index === photos.length - 1} aria-label={t("deal.nextPhoto")}>
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div className="thumbs" role="tablist" aria-label={t("deal.photos")}>
          {photos.map((p, i) => (
            <button key={p} type="button" role="tab" aria-selected={i === index} aria-current={i === index} aria-label={t("deal.photoN", { n: i + 1 })} onClick={() => api?.scrollTo(i)}>
              <img src={thumbUrl(p, "logo")} alt="" loading="lazy" width={72} height={72} />
            </button>
          ))}
        </div>
      )}
      <Dialog.Root open={zoom != null} onOpenChange={(o) => !o && setZoom(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" style={{ background: "rgba(20,33,61,.85)" }} />
          <Dialog.Content className="zoom" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">{deal.title}</Dialog.Title>
            {zoom && <img src={thumbUrl(zoom, "full")} alt={deal.title} />}
            <Dialog.Close className="icon-btn" aria-label={t("close")}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}

function ShareButton({ deal }: { deal: Campaign }) {
  const [copied, setCopied] = useState(false);
  const { t } = useT();
  const share = async () => {
    const url = shareUrl(deal.id);
    if (navigator.share) {
      try {
        await navigator.share({ title: deal.title, url });
        return;
      } catch {
        // closed by the user: fall through to copying
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* no clipboard: nothing to do */
    }
  };
  return (
    <button type="button" className="btn btn-ghost" onClick={share}>
      <Share2 aria-hidden="true" />
      {copied ? t("deal.copied") : t("deal.share")}
    </button>
  );
}

export function DealPage() {
  const { id = "" } = useParams();
  const query = useDeal(id);
  useSeen("deal", query.data?.id);
  const feed = useFeed();
  const { data: categories } = useCategories();
  const { data: subs } = useSubcategories();
  const deal = query.data ?? null;
  const paths = usePaths();
  const { t, lang } = useT();
  usePageTitle(deal ? deal.title : null);

  const similar = useMemo(() => {
    if (!deal || !feed.data) return undefined;
    const others = feed.data.filter((c) => c.id !== deal.id && c.imageUrl);
    const sameSub = deal.subcategorySlug ? others.filter((c) => c.subcategorySlug === deal.subcategorySlug) : [];
    const sameCat = others.filter((c) => c.category === deal.category && !sameSub.includes(c));
    const byDiscount = (a: Campaign, b: Campaign) => discountPercent(b) - discountPercent(a);
    return pickAcrossStores([...sameSub.sort(byDiscount), ...sameCat.sort(byDiscount)], 12);
  }, [deal, feed.data]);

  if (query.isError && !deal)
    return (
      <div className="shell">
        <ErrorState title={t("deal.openError")} onRetry={() => query.refetch()} />
      </div>
    );
  if (query.isPending && !deal)
    return (
      <div className="shell">
        <div className="deal-page" aria-busy="true">
          <div className="skel" style={{ aspectRatio: "1", borderRadius: 22 }} />
          <div style={{ display: "grid", gap: 14 }}>
            <div className="skel" style={{ height: 40, width: "85%" }} />
            <div className="skel" style={{ height: 24, width: "40%" }} />
            <div className="skel" style={{ height: 90, borderRadius: 22 }} />
            <div className="skel" style={{ height: 56, borderRadius: 999 }} />
          </div>
        </div>
      </div>
    );
  if (!deal)
    return (
      <div className="shell">
        <EmptyState
          art="ending"
          title={t("deal.notFound")}
          text={t("deal.notFoundText")}
          action={
            <Link className="btn btn-dark" to={paths.search()}>
              {t("deal.browseActive")}
            </Link>
          }
        />
      </div>
    );

  const category = categories?.find((c) => c.slug === deal.category);
  const sub = subs?.find((s) => s.slug === deal.subcategorySlug);
  const expired = isExpired(deal);
  const left = timeLeft(deal, Date.now(), lang);
  const pct = discountPercent(deal);
  const outbound = deal.source ? withUtm(deal.source, deal.storeSlug) : null;

  return (
    <div className="shell">
      <div className="page-head" style={{ paddingBottom: 0 }}>
        <Crumbs
          items={[
            { to: paths.home, label: t("nav.home") },
            ...(category ? [{ to: paths.category(category.slug), label: category.name }] : []),
            ...(deal.store ? [{ to: paths.store(deal.storeSlug), label: deal.store.name }] : []),
            { label: deal.title },
          ]}
        />
      </div>
      <article className="deal-page">
        <Gallery deal={deal} />
        <div className="deal-info">
          {deal.store && (
            <div className="store-line">
              <StoreLogo name={deal.store.name} url={deal.store.logoUrl} size={44} />
              <Link to={paths.store(deal.storeSlug)}>{deal.store.name}</Link>
              <FollowButton storeSlug={deal.storeSlug} storeName={deal.store.name} />
            </div>
          )}
          <h1>{deal.title}</h1>
          <div className="price-block">
            {deal.price ? <b className="num">{deal.price}</b> : deal.discountLabel ? <span className="label">{deal.discountLabel}</span> : pct > 0 ? <b className="num">-{pct}%</b> : null}
            {deal.oldPrice && deal.oldPrice !== deal.price && <s className="num">{deal.oldPrice}</s>}
            {deal.price && pct > 0 && <span className="save num">-{pct}%</span>}
          </div>
          <dl className="facts">
            <dt>{t("deal.ends")}</dt>
            <dd className={!expired && endingSoon(deal) ? "deal-meta urgent" : undefined} style={{ fontSize: "inherit" }}>
              {expired ? t("deal.expired") : deal.endDateEstimated ? t("deal.noEnd") : `${formatDate(deal.endsAt, lang)}${left ? `, ${left}` : ""}`}
            </dd>
            {category && (
              <>
                <dt>{t("deal.category")}</dt>
                <dd>
                  <Link className="link" to={paths.category(category.slug)}>
                    {category.name}
                  </Link>
                  {sub && !sub.slug.endsWith("-diger") ? `, ${sub.name}` : ""}
                </dd>
              </>
            )}
            {deal.locations.length > 0 && (
              <>
                <dt>{t("deal.where")}</dt>
                <dd>{deal.locations.join("; ")}</dd>
              </>
            )}
            {deal.source && (
              <>
                <dt>{t("deal.source")}</dt>
                <dd>{siteLabel(deal.source)}</dd>
              </>
            )}
          </dl>
          <div className="cta-row">
            {outbound ? (
              <a className="btn btn-primary btn-lg" href={outbound} target="_blank" rel="noopener nofollow" onClick={() => usage.toStore(deal.id)}>
                {t("deal.goStore")}
                <ExternalLink aria-hidden="true" />
              </a>
            ) : (
              <span className="btn btn-soft btn-lg" aria-disabled="true">
                {t("deal.noLink")}
              </span>
            )}
            <SaveButton deal={deal} />
            <ShareButton deal={deal} />
          </div>
          <p className="fine">{t("deal.fine")}</p>
          {deal.description && (
            <section className="desc" aria-labelledby="deal-desc">
              <h2 id="deal-desc">{t("deal.desc")}</h2>
              <p>{deal.description}</p>
            </section>
          )}
        </div>
      </article>
      <div style={{ marginInline: "calc(var(--gutter) * -1)" }}>
        <DealRow id="similar" title={t("deal.similar")} deals={similar} more={category ? { to: paths.category(category.slug) } : undefined} />
      </div>
    </div>
  );
}
