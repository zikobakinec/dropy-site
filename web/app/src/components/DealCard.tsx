import { Clock, ImageOff } from "lucide-react";
import { memo, useState } from "react";
import { Link } from "react-router";
import { discountText, endingSoon, timeLeft, type Campaign } from "../lib/campaign";
import { thumbUrl } from "../lib/image-url";
import { usePaths, useT } from "../i18n";
import { CompareLine } from "./CompareLine";
import { StoreLogo } from "./StoreLogo";
import { CardSave } from "./SaveButtons";

function DealImage({ deal, size, eager }: { deal: Campaign; size: "card" | "wide"; eager?: boolean }) {
  const [src, setSrc] = useState(() => thumbUrl(deal.imageUrl, size));
  if (!src)
    return (
      <div className="noimg">
        <ImageOff aria-hidden="true" />
      </div>
    );
  return (
    <img
      src={src}
      alt=""
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      width={size === "wide" ? 900 : 520}
      height={size === "wide" ? 562 : 520}
      // The proxy failed (some stores block it): try the original once, then the placeholder.
      onError={() => setSrc((cur) => (cur && cur !== deal.imageUrl ? deal.imageUrl : undefined))}
    />
  );
}

export function DiscountTag({ deal }: { deal: Campaign }) {
  const text = discountText(deal);
  if (!text) return null;
  return <span className={text.startsWith("-") ? "tag" : "tag text"}>{text}</span>;
}

type Props = { deal: Campaign; variant?: "card" | "feature"; eager?: boolean; action?: React.ReactNode };

export const DealCard = memo(function DealCard({ deal, variant = "card", eager, action }: Props) {
  const paths = usePaths();
  const { lang } = useT();
  const left = timeLeft(deal, Date.now(), lang);
  const urgent = endingSoon(deal) && Date.parse(deal.endsAt) - Date.now() < 48 * 3_600_000;
  return (
    <article className={variant === "feature" ? "feature-card" : "deal-card"}>
      <Link className="cover" to={paths.deal(deal.id)} aria-label={`${deal.title}${deal.store ? `, ${deal.store.name}` : ""}`} />
      <div className="deal-media">
        <DealImage deal={deal} size={variant === "feature" ? "wide" : "card"} eager={eager} />
        <DiscountTag deal={deal} />
      </div>
      {action ?? <CardSave deal={deal} />}
      <div className="deal-body">
        {deal.store && (
          <div className="deal-store">
            <StoreLogo name={deal.store.name} url={deal.store.logoUrl} size={20} />
            <span>{deal.store.name}</span>
          </div>
        )}
        <h3 className="deal-title">{deal.title}</h3>
        <div className="deal-price">
          {deal.price && <b className="num">{deal.price}</b>}
          {deal.oldPrice && deal.oldPrice !== deal.price && <s className="num">{deal.oldPrice}</s>}
        </div>
        <div className="deal-foot">
          <CompareLine dealId={deal.id} />
          {left && (
            <div className={urgent ? "deal-meta urgent" : "deal-meta"}>
              <Clock aria-hidden="true" />
              {left}
            </div>
          )}
        </div>
      </div>
    </article>
  );
});
