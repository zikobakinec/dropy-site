import { Tag } from "lucide-react";
import { Link } from "react-router";
import type { Category } from "../data/types";
import { PASTEL, categoryArt, shortCategoryName } from "../lib/categories";
import { usePaths, useT } from "../i18n";

/** Category tiles with the app's pre-rendered 3D icons (plain images: no WebGL on this part of the page). */
export function CategoryTiles({ categories, counts }: { categories: Category[] | undefined; counts: Map<string, number> | null }) {
  const paths = usePaths();
  const { t } = useT();
  if (!categories)
    return (
      <div className="cat-grid" aria-hidden="true">
        {Array.from({ length: 9 }, (_, i) => (
          <div key={i} className="skel" style={{ height: 148, borderRadius: 22 }} />
        ))}
      </div>
    );
  const list = categories.filter((c) => !counts || (counts.get(c.slug) ?? 0) > 0);
  return (
    <ul className="cat-grid" style={{ listStyle: "none", margin: 0, padding: 0 }}>
      {list.map((c) => {
        const art = categoryArt(c.icon);
        const n = counts?.get(c.slug);
        return (
          <li key={c.slug}>
            <Link className="cat-tile" to={paths.category(c.slug)} style={{ "--tile": PASTEL[c.icon] ?? "var(--muted)" } as React.CSSProperties}>
              {art ? (
                <img src={art} alt="" width={74} height={74} loading="lazy" decoding="async" />
              ) : (
                <span className="ph">
                  <Tag aria-hidden="true" />
                </span>
              )}
              <b>{shortCategoryName(c.name)}</b>
              {n != null && <small className="num">{t("count.deals", { n })}</small>}
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
