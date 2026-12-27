import { memo, useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Link } from "react-router";
import { useT } from "../i18n";
import { thumbUrl } from "../lib/image-url";

export type ShelfTile = { slug: string; name: string; img?: string | null; to: string; selected?: boolean };

/** A shelf as a picture with its name: a subcategory, or one kind of thing in it. */
export const ShelfPicture = memo(function ShelfPicture({ tile, onOpen }: { tile: ShelfTile; onOpen?: () => void }) {
  const [src, setSrc] = useState(() => (tile.img ? thumbUrl(tile.img, "logo") : undefined));
  return (
    <Link className={tile.selected ? "shelf-tile on" : "shelf-tile"} to={tile.to} aria-current={tile.selected ? "true" : undefined} preventScrollReset={!onOpen} onClick={onOpen}>
      <span className="shelf-photo">
        {src ? <img src={src} alt="" width={96} height={96} loading="lazy" decoding="async" onError={() => setSrc((cur) => (cur && cur !== tile.img ? (tile.img ?? undefined) : undefined))} /> : <b>{tile.name.slice(0, 1)}</b>}
      </span>
      <span>{tile.name}</span>
    </Link>
  );
});

/** The shelves under the present one, in one line that moves sideways. */
export function ShelfRow({ tiles, label }: { tiles: ShelfTile[]; label: string }) {
  const { t } = useT();
  const track = useRef<HTMLUListElement>(null);
  const [can, setCan] = useState({ prev: false, next: false });
  const sync = () => {
    const el = track.current;
    if (el) setCan({ prev: el.scrollLeft > 4, next: el.scrollLeft + el.clientWidth < el.scrollWidth - 4 });
  };
  useEffect(() => {
    sync();
    window.addEventListener("resize", sync);
    return () => window.removeEventListener("resize", sync);
  }, [tiles.length]);
  if (tiles.length < 2) return null;
  const move = (way: number) => track.current?.scrollBy({ left: way * track.current.clientWidth * 0.8, behavior: "smooth" });
  return (
    <nav className="shelf-row" aria-label={label}>
      <ul ref={track} onScroll={sync}>
        {tiles.map((x) => (
          <li key={x.slug}>
            <ShelfPicture tile={x} />
          </li>
        ))}
      </ul>
      {can.prev && (
        <button type="button" className="icon-btn prev" onClick={() => move(-1)} aria-label={t("row.prev", { label })}>
          <ChevronLeft aria-hidden="true" />
        </button>
      )}
      {can.next && (
        <button type="button" className="icon-btn next" onClick={() => move(1)} aria-label={t("row.next", { label })}>
          <ChevronRight aria-hidden="true" />
        </button>
      )}
    </nav>
  );
}
