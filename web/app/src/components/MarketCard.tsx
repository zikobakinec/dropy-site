import { Clock, ImageOff } from "lucide-react";
import { memo, useState } from "react";
import { Link } from "react-router";
import type { MarketItem } from "../data/market";
import { usePaths, useT } from "../i18n";
import { timeLeft } from "../lib/campaign";
import { thumbUrl } from "../lib/image-url";
import { CompareLine } from "./CompareLine";
import { StoreLogo } from "./StoreLogo";

/** A market's product (a leaflet's or the market's own list): the deals' card, with its own page. */
export const MarketCard = memo(function MarketCard({ item, store, eager }: { item: MarketItem; store?: { name: string; logoUrl?: string }; eager?: boolean }) {
  const { lang } = useT();
  const paths = usePaths();
  const [src, setSrc] = useState(() => thumbUrl(item.imageUrl, "card"));
  const left = timeLeft({ endsAt: item.endsAt, endDateEstimated: false }, Date.now(), lang);
  const tag = item.discountPct ? `-${item.discountPct}%` : item.rangeLabel;
  return (
    <article className="deal-card" title={item.conditions}>
      <Link className="cover" to={paths.product(`deal:${item.id}`)} aria-label={`${item.title}${store ? `, ${store.name}` : ""}`} />
      <div className="deal-media">
        {src ? (
          <img src={src} alt="" loading={eager ? "eager" : "lazy"} decoding="async" width={520} height={520} onError={() => setSrc((cur) => (cur && cur !== item.imageUrl ? item.imageUrl : undefined))} />
        ) : (
          <div className="noimg">
            <ImageOff aria-hidden="true" />
          </div>
        )}
        {tag && <span className={tag.startsWith("-") ? "tag" : "tag text"}>{tag}</span>}
      </div>
      <div className="deal-body">
        {store && (
          <div className="deal-store">
            <StoreLogo name={store.name} url={store.logoUrl} size={20} />
            <span>{store.name}</span>
          </div>
        )}
        <h3 className="deal-title">{item.title}</h3>
        <div className="deal-price">
          {item.price && <b className="num">{item.price}</b>}
          {item.oldPrice && item.oldPrice !== item.price && <s className="num">{item.oldPrice}</s>}
        </div>
        <div className="deal-foot">
          <CompareLine dealId={item.id} />
          {left && (
            <div className="deal-meta">
              <Clock aria-hidden="true" />
              {left}
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
