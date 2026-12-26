import { Store, TrendingDown } from "lucide-react";
import { useComparedStores } from "../data/compare-queries";
import { useT } from "../i18n";

/** On a card: "5 mağazada ən ucuz" or "5 mağazada satılır"; nothing when only this store has the product. */
export function CompareLine({ dealId }: { dealId: string }) {
  const { t } = useT();
  const stores = useComparedStores(dealId);
  if (!stores) return null;
  const cheapest = stores < 0;
  const Icon = cheapest ? TrendingDown : Store;
  return (
    <div className={cheapest ? "compare-line good" : "compare-line"}>
      <Icon aria-hidden="true" />
      {t(cheapest ? "compare.lineCheapest" : "compare.lineStores", { count: Math.abs(stores) })}
    </div>
  );
}
