import { Link } from "react-router";
import type { Campaign } from "../lib/campaign";
import { RowArrows, RowTrack, useRow } from "./Carousel";
import { DealCard } from "./DealCard";
import { SkeletonCard } from "./States";
import { useT } from "../i18n";

type Props = {
  id: string;
  title: string;
  hint?: string;
  deals: Campaign[] | undefined;
  more?: { to: string; label?: string };
  featured?: boolean;
  renderAction?: (deal: Campaign) => React.ReactNode;
};

/** A titled home row of deal cards with arrows and a "see all" link. Hidden when it has nothing to show. */
export function DealRow({ id, title, hint, deals, more, featured, renderAction }: Props) {
  const row = useRow();
  const { t } = useT();
  if (deals && deals.length === 0) return null;
  return (
    <section className="section" aria-labelledby={id}>
      <div className="shell">
        <div className="section-head">
          <div>
            <h2 id={id}>{title}</h2>
            {hint && <p>{hint}</p>}
          </div>
          <div className="section-tools">
            {more && (
              <Link className="link" to={more.to}>
                {more.label ?? t("row.seeAll")}
              </Link>
            )}
            {deals && <RowArrows row={row} label={title} />}
          </div>
        </div>
        <RowTrack row={row} featured={featured}>
          {deals
            ? deals.map((d) => <DealCard key={d.id} deal={d} variant={featured ? "feature" : "card"} action={renderAction?.(d)} />)
            : Array.from({ length: featured ? 3 : 5 }, (_, i) => <SkeletonCard key={i} />)}
        </RowTrack>
      </div>
    </section>
  );
}
