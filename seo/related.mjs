// The deals shown under a deal (SEO audit 2026-12-23, issue 3). Every product
// page must be reachable by links: 7,050 of them had none.
import { pricesOf } from "./generate.mjs";

const SHOWN = 8;
const byId = (a, b) => String(a.id).localeCompare(String(b.id));

/**
 * related(deals)(c) → up to 8 deals: four from the same shelf at the nearest
 * price, the same kind of product first, each from another store; two more from the same store; and the next
 * two in the shelf's fixed order. The last two make a ring through every page,
 * so each one is linked from at least two others.
 */
export function related(deals) {
  const price = new Map(deals.map((c) => [c.id, pricesOf(c)?.newPrice]));
  // "Kabura …", "Televizor …": the first word says what the product is.
  const kindOf = (c) => `${shelfOf(c)}|${c.title.trim().split(/\s+/)[0].toLocaleLowerCase("az")}`;
  const shelfOf = (c) => `${c.categories.slug}|${c.subcategory_id ?? ""}`;
  const group = (key) => {
    const lists = new Map();
    for (const c of deals) {
      if (!lists.has(key(c))) lists.set(key(c), []);
      lists.get(key(c)).push(c);
    }
    return lists;
  };
  // Shelf, category and store lists by price, with each deal's place in them.
  const byPrice = (lists) => {
    const place = new Map();
    for (const list of lists.values()) {
      list.sort((a, b) => (price.get(a.id) ?? 0) - (price.get(b.id) ?? 0) || byId(a, b));
      list.forEach((c, i) => place.set(c.id, i));
    }
    return { lists, place };
  };
  const kinds = byPrice(group(kindOf));
  const shelves = byPrice(group(shelfOf));
  const categories = byPrice(group((c) => c.categories.slug));
  const stores = byPrice(group((c) => `${c.stores.slug}|${c.categories.slug}`));

  // The ring: a category's deals shelf by shelf; tiny categories share one ring.
  const next = new Map();
  const rings = [];
  const rest = [];
  for (const list of group((c) => c.categories.slug).values()) (list.length > 2 ? rings : rest).push(list);
  for (const list of [...rings, rest.flat()]) {
    list.sort((a, b) => shelfOf(a).localeCompare(shelfOf(b)) || byId(a, b));
    list.forEach((c, i) => next.set(c.id, [list[(i + 1) % list.length], list[(i + 2) % list.length]]));
  }

  const same = (a, b) => a.id === b.id || (a.stores.slug === b.stores.slug && a.title === b.title);

  return (c) => {
    const picked = [];
    const has = (o) => picked.some((p) => p.id === o.id);
    /** Adds up to `n` deals from `list`, nearest price first. */
    const add = (list, at, n, accept = () => true) => {
      const mine = price.get(c.id);
      const far = (o) => (!o ? Infinity : mine && price.get(o.id) ? Math.abs(Math.log(price.get(o.id) / mine)) : 99);
      let [lo, hi, left] = [at - 1, at + 1, n];
      while (left > 0 && (lo >= 0 || hi < list.length)) {
        const o = far(list[lo]) < far(list[hi]) || hi >= list.length ? list[lo--] : list[hi++];
        if (o.unseen || same(o, c) || has(o) || !accept(o)) continue;
        picked.push(o);
        left--;
      }
    };
    const otherStore = (o) => o.stores.slug !== c.stores.slug && !picked.some((p) => p.stores.slug === o.stores.slug);
    const shelf = [shelves.lists.get(shelfOf(c)), shelves.place.get(c.id)];
    const category = [categories.lists.get(c.categories.slug), categories.place.get(c.id)];
    add(kinds.lists.get(kindOf(c)), kinds.place.get(c.id), 4, otherStore);
    add(...shelf, 4 - picked.length, otherStore);
    add(...shelf, 4 - picked.length);
    const near = picked.length;
    add(stores.lists.get(`${c.stores.slug}|${c.categories.slug}`), stores.place.get(c.id), 2, (o) => o.subcategory_id === c.subcategory_id);
    const ring = next.get(c.id).filter((o, i, two) => o.id !== c.id && !has(o) && two.findIndex((t) => t.id === o.id) === i);
    picked.push(...ring);
    add(...shelf, SHOWN - picked.length);
    // A shelf with almost nothing on it: the category's nearest prices.
    if (near < 4) add(...category, SHOWN - picked.length);
    return picked;
  };
}
