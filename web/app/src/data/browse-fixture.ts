// The list's answers for VITE_DATA=fixtures: the same questions the server is
// asked, answered from the test feed. A title's first part is its kind
// ("Smartfon 256 GB, qara" → "Smartfon 256 GB"), its store's name its brand.
import { discountPercent, mapCampaignRow, type CampaignRow } from "../lib/campaign";
import type { BrowseRow, Facets, Section, Shelf, Value } from "../lib/browse";
import { matchesQuery } from "../lib/category-browse";
import { fixtureFeed } from "./fixtures";
import type { BrowseAsk, BrowseSource } from "./browse";

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const slug = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, "-").replace(/^-|-$/g, "");
const COLOURS = ["qara", "boz"];

type Card = { row: CampaignRow; cat: string; sub: string; type: string; typeName: string; brand: string; store: string; storeName: string; colour: string | null; price: number | null; pct: number };
let cards: Card[] | null = null;
const all = () =>
  (cards ??= fixtureFeed().map((row) => {
    const typeName = row.title.split(",")[0]!.trim();
    return {
      row,
      cat: row.categories?.slug ?? "",
      sub: row.subcategories?.slug ?? "",
      type: slug(typeName),
      typeName,
      brand: row.stores?.name.split(" ")[0] ?? "",
      store: row.stores?.slug ?? "",
      storeName: row.stores?.name ?? "",
      colour: COLOURS.find((c) => row.title.includes(`, ${c}`)) ?? null,
      price: row.price == null ? null : Number(row.price),
      pct: discountPercent(mapCampaignRow(row)),
    };
  }));

type Asked = { cat?: string[]; sub?: string[]; type?: string[]; brand?: string[]; store?: string[]; attrs?: { reng?: string[] }; price?: [number | null, number | null]; pct?: number; drop?: boolean };
type Test = "cat" | "sub" | "type" | "brand" | "store" | "reng" | "price" | "pct" | "drop";

/** No history here: every other percent counts as got cheaper this week. */
const dropped = (c: Card) => c.pct % 2 === 0 && c.price != null;

function passes(c: Card, f: Asked, skip: Test[] = []): boolean {
  const inList = (key: "cat" | "sub" | "type" | "brand" | "store") => skip.includes(key) || !f[key]?.length || f[key].includes(c[key]);
  const [min, max] = f.price ?? [null, null];
  return (
    inList("cat") && inList("sub") && inList("type") && inList("brand") && inList("store") &&
    (skip.includes("reng") || !f.attrs?.reng?.length || f.attrs.reng.includes(c.colour ?? "")) &&
    (skip.includes("pct") || !f.pct || c.pct >= f.pct) &&
    (skip.includes("drop") || !f.drop || dropped(c)) &&
    (skip.includes("price") || !f.price || (c.price != null && (min == null || c.price >= min) && (max == null || c.price <= max)))
  );
}

function counted(list: Card[], key: (c: Card) => string | null, name?: (c: Card) => Partial<Value>): Value[] {
  const n = new Map<string, Value>();
  for (const c of list) {
    const v = key(c);
    if (!v) continue;
    const old = n.get(v);
    if (old) old.n++;
    else n.set(v, { v, n: 1, ...name?.(c) });
  }
  return [...n.values()].sort((a, b) => b.n - a.n || (a.v < b.v ? -1 : 1));
}

const ORDER: Partial<Record<BrowseAsk["sort"], (a: Card, b: Card) => number>> = {
  discount: (a, b) => b.pct - a.pct,
  price_asc: (a, b) => (a.price ?? 1e9) - (b.price ?? 1e9),
  price_desc: (a, b) => (b.price ?? -1) - (a.price ?? -1),
  new: (a, b) => Date.parse(b.row.created_at ?? "") - Date.parse(a.row.created_at ?? ""),
  ending: (a, b) => Date.parse(a.row.end_date) - Date.parse(b.row.end_date),
};

const typed = (q: string | null) => (q ? all().filter((c) => matchesQuery(c.row.title, q)) : all());

export const browseFixture: BrowseSource = {
  async page({ query, filters, sort, offset, limit }) {
    await wait(150);
    const f = filters as Asked;
    let corrected: string | null = null;
    let found = typed(query);
    if (query && found.length === 0) {
      // One letter too few is a slip of the finger here.
      const near = all().find((c) => c.typeName.toLowerCase().split(" ").some((w) => w.length > 4 && w.slice(0, -1) === query.toLowerCase()));
      corrected = near ? near.typeName.toLowerCase().split(" ").find((w) => w.slice(0, -1) === query.toLowerCase())! : null;
      if (corrected) found = typed(corrected);
    }
    const hits = found.filter((c) => passes(c, f)).sort(ORDER[sort] ?? (() => 0));
    const without = (...skip: Test[]) => found.filter((c) => passes(c, f, skip));
    const facets: Partial<Facets> = hits.length === 0 ? {} : {
      cat: counted(without("cat", "sub", "type"), (c) => c.cat),
      sub: counted(without("sub", "type"), (c) => c.sub),
      type: counted(without("type"), (c) => c.type, (c) => ({ l: c.typeName, s: c.sub })),
      brand: counted(without("brand"), (c) => c.brand),
      store: counted(without("store"), (c) => c.store, (c) => ({ l: c.storeName })),
      attrs: [{ k: "reng", o: counted(without("reng"), (c) => c.colour, (c) => ({ l: c.colour === "qara" ? "Qara" : "Boz" })) }].filter((a) => a.o.length > 0),
      price: [[null, 50], [50, 200], [200, null]].map(([min, max]) => ({ min: min!, max: max!, n: without("price").filter((c) => c.price != null && (min == null || c.price >= min) && (max == null || c.price < max)).length })).filter((b) => b.n > 0),
      pct: [10, 20, 30, 40, 50].map((v) => ({ v, n: without("pct").filter((c) => c.pct >= v).length })).filter((x) => x.n > 0),
      drop: without("drop").filter(dropped).length,
    };
    return {
      total: hits.length,
      corrected,
      near: false,
      items: hits.slice(offset, offset + limit).map((c): BrowseRow => ({ ...c.row, type: c.type, brand: c.brand, tier: 0 })),
      ...(offset === 0 ? { facets } : {}),
    };
  },
  async sections() {
    return counted(all(), (c) => c.cat).map(({ v, n }): Section => ({ v, n, img: null }));
  },
  async tree(cat) {
    const mine = all().filter((c) => c.cat === cat);
    return counted(mine, (c) => c.sub).map(({ v, n }): Shelf => {
      const inside = mine.filter((c) => c.sub === v);
      return { v, n, img: inside[0]!.row.image_url, types: counted(inside, (c) => c.type, (c) => ({ l: c.typeName })).map((x) => ({ v: x.v, l: x.l!, n: x.n, img: inside.find((c) => c.type === x.v)!.row.image_url })) };
    });
  },
  async suggest(query) {
    await wait(60);
    const found = typed(query);
    const store = query && all().find((c) => c.storeName.toLowerCase().startsWith(query.toLowerCase()));
    return {
      hints: [
        ...counted(query ? found : [], (c) => c.type).slice(0, 4).map(({ v }) => {
          const c = found.find((x) => x.type === v)!;
          return { t: "type" as const, v, l: c.typeName, sub: c.sub, cat: c.cat };
        }),
        ...(store ? [{ t: "store" as const, v: store.store, l: store.storeName }] : []),
      ],
      items: found.slice(0, 4).map(({ row, price }) => ({ id: row.id, title: row.title, price, old_price: row.old_price == null ? null : Number(row.old_price), market: false, store: row.stores?.name ?? "", image_url: row.image_url })),
    };
  },
  async popular() {
    return ["qulaqlıq", "palto"];
  },
};
