import { Dialog } from "radix-ui";
import { ChevronDown, ChevronRight, LayoutGrid, X } from "lucide-react";
import { useRef, useState } from "react";
import { Link } from "react-router";
import { useBrowseTree, useCategoryCounts } from "../data/browse-queries";
import { useCategories, useSubcategories } from "../data/queries";
import { usePaths, useT } from "../i18n";
import { shelfOrder, shelfQuery } from "../lib/browse";
import { categoryArt } from "../lib/categories";
import { ShelfPicture } from "./ShelfTiles";

/** A subcategory's kinds shown here, full rows of three on a phone (a wide screen shows one row of eight); its own page has them all. */
const KINDS = 9;
/** Market leads, then the shelves most come for; the rest by how full they are (the app's category-order.ts). */
const FIRST = ["market", "elektronika", "geyim", "gozellik"];

/**
 * Every shelf in one place, three levels deep: the categories on the left, on
 * the right everything inside the chosen one, a subcategory's name with a
 * picture for each kind of thing in it.
 */
export function CategoriesMenu() {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="nav-item" aria-label={t("nav.categories")}>
        <LayoutGrid aria-hidden="true" />
        <span className="label">{t("nav.categories")}</span>
        <ChevronDown className="chevron" aria-hidden="true" />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="mega" aria-describedby={undefined}>
          <Shelves close={() => setOpen(false)} />
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

function Shelves({ close }: { close: () => void }) {
  const paths = usePaths();
  const { t, num } = useT();
  const { data: categories } = useCategories();
  const { data: subcategories } = useSubcategories();
  const counts = useCategoryCounts();
  const [chosen, setChosen] = useState<string | null>(null);
  const pane = useRef<HTMLDivElement>(null);
  const wait = useRef<ReturnType<typeof setTimeout>>(undefined);

  const place = (slug: string) => (FIRST.includes(slug) ? FIRST.indexOf(slug) : FIRST.length);
  const rail = (categories ?? [])
    .filter((c) => !counts || (counts.get(c.slug) ?? 0) > 0)
    .sort((a, b) => place(a.slug) - place(b.slug) || (a.slug === "diger" ? 1 : 0) - (b.slug === "diger" ? 1 : 0) || (counts?.get(b.slug) ?? 0) - (counts?.get(a.slug) ?? 0));
  const cat = rail.find((c) => c.slug === chosen) ?? rail[0];
  const { shelves, isPending } = useBrowseTree(cat?.slug);
  const names = new Map((subcategories ?? []).map((s) => [s.slug, s.name]));
  const named = shelfOrder(shelves).filter((s) => names.has(s.v));
  const deep = named.filter((s) => s.types.length > 1);
  const flat = named.filter((s) => s.types.length <= 1);

  const pick = (slug: string) => {
    clearTimeout(wait.current);
    setChosen(slug);
    pane.current?.scrollTo({ top: 0 });
  };
  const at = (p: Parameters<typeof shelfQuery>[0]) => paths.category(cat!.slug) + shelfQuery(p);

  return (
    <>
      <div className="mega-head">
        <Dialog.Title asChild>
          <h2>{t("nav.categories")}</h2>
        </Dialog.Title>
        <Dialog.Close className="icon-btn" aria-label={t("close")}>
          <X aria-hidden="true" />
        </Dialog.Close>
      </div>
      <div className="mega-body">
        <div className="mega-rail" role="tablist" aria-orientation="vertical" aria-label={t("nav.categories")}>
          {rail.map((c) => {
            const art = categoryArt(c.icon);
            return (
              <button
                key={c.slug}
                type="button"
                role="tab"
                aria-selected={c.slug === cat?.slug}
                aria-controls="mega-pane"
                onClick={() => pick(c.slug)}
                // Passing over a line on the way to the shelves must not change them.
                onPointerEnter={(e) => {
                  if (e.pointerType === "mouse") wait.current = setTimeout(() => pick(c.slug), 140);
                }}
                onPointerLeave={() => clearTimeout(wait.current)}
              >
                {art ? <img src={art} alt="" width={40} height={40} /> : <span className="ph" />}
                <span>{c.name}</span>
              </button>
            );
          })}
        </div>
        <div className="mega-pane" id="mega-pane" role="tabpanel" ref={pane} aria-label={cat?.name}>
          {cat && (
            <>
              <Link className="mega-title" to={paths.category(cat.slug)} onClick={close}>
                <span>
                  <b>{cat.name}</b>
                  {counts && <small className="num">{t("b.count", { count: num(counts.get(cat.slug) ?? 0) })}</small>}
                </span>
                <span className="link">{t("row.seeAll")}</span>
                <ChevronRight aria-hidden="true" />
              </Link>
              {isPending && <div className="skel" style={{ height: 320, borderRadius: 18 }} />}
              <div className="mega-shelves" key={cat.slug}>
                {deep.map((s) => (
                  <section key={s.v} aria-label={names.get(s.v)}>
                    <Link className="mega-sub" to={at({ sub: s.v })} onClick={close}>
                      <b>{names.get(s.v)}</b>
                      <small className="num">{num(s.n)}</small>
                      <ChevronRight aria-hidden="true" />
                    </Link>
                    <div className="mega-tiles kinds">
                      {s.types.slice(0, KINDS).map((x) => (
                        <ShelfPicture key={x.v} tile={{ slug: x.v, name: x.l, img: x.img, to: at({ sub: s.v, type: x.v }) }} onOpen={close} />
                      ))}
                    </div>
                  </section>
                ))}
                {/* Shelves with one kind of thing in them stand together as pictures of their own. */}
                {flat.length > 0 && (
                  <section aria-label={deep.length > 0 ? t("mega.more") : cat.name}>
                    {deep.length > 0 && <p className="mega-sub"><b>{t("mega.more")}</b></p>}
                    <div className="mega-tiles">
                      {flat.map((s) => (
                        <ShelfPicture key={s.v} tile={{ slug: s.v, name: names.get(s.v)!, img: s.img, to: at({ sub: s.v }) }} onOpen={close} />
                      ))}
                    </div>
                  </section>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
