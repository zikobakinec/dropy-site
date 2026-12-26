// Copied from dropy-aqreqator apps/mobile/src/lib/phone-compare.ts so the site compares
// exactly like the app. Keep the two in step when one changes.

// "Harada ucuzdur" (owner 2026-12-22): one phone's price at every store,
// discounted or not, from the phone_prices RPC (migration 0186 over
// price_offers, refreshed daily by services/ingestion/src/price-catalog).
// The server picks the model the text names; this file decides whether a
// text is worth asking about, and turns the rows into variants (storage +
// RAM) with the cheapest offer per store.

/** One row of the phone_prices RPC. */
export type PhonePriceRow = {
  brand: string;
  model: string;
  storage_gb: number;
  ram_gb: number | null;
  color: string | null;
  store_name: string;
  store_domain: string;
  store_logo_url: string | null;
  price_azn: number | string;
  old_price_azn: number | string | null;
  in_stock: boolean | null;
  monthly_credit_azn: number | string | null;
  url: string;
  image_url: string | null;
  checked_at: string;
  /** The store's title says NFC / no NFC; null when it says neither (since 0188). */
  nfc?: boolean | null;
};

export type PhoneOffer = {
  store: string;
  domain: string;
  logoUrl: string | null;
  price: number;
  oldPrice: number | null;
  /** null = the store's site doesn't show stock. */
  inStock: boolean | null;
  url: string;
  color: string | null;
  imageUrl: string | null;
  checkedAt: string;
  /** The last day of a leaflet's price; any other price is only as good as its last check. */
  until?: string | null;
  /** What kind of product it is; a phone's row does not say. */
  category?: string;
};

/** One version of a product at every store that sells it. */
export type PriceVariant = {
  key: string;
  /** "256 GB", "8/256 GB", "8/256 GB · NFC", "1 TB"; a device's: device-compare.ts. */
  label: string;
  /** One offer per store: buyable ones (in stock or unknown) by price, out-of-stock ones last. */
  offers: PhoneOffer[];
};

export type PhoneVariant = PriceVariant & {
  storageGb: number;
  ramGb: number | null;
  nfc: boolean | null;
};

/**
 * One model with its versions: a phone, a tablet / smartwatch / computer
 * ("device"), or anything else on the electronics, market and beauty shelves
 * ("goods"); the last two: device-compare.ts.
 */
export type PriceComparison<V extends PriceVariant = PriceVariant> = {
  kind: "phone" | "device" | "goods";
  brand: string;
  model: string;
  variants: V[];
  defaultKey: string;
  /**
   * The variant that is the text's phone in every parameter (model, 4G / 5G,
   * storage, RAM, NFC), or null when no store sells that one or the text
   * leaves one out. A deal page may only compare with this one: 256 GB
   * prices say nothing about a 1 TB phone.
   */
  exactKey: string | null;
};

export type PhoneComparison = PriceComparison<PhoneVariant>;

// Every phone brand the price catalog reads (2026-12-22: all brands, not only Apple / Samsung / Xiaomi).
const BRAND_WORD =
  /(^|[^a-z])(iphone|galaxy|samsung|redmi|xiaomi|poco|honor|huawei|tecno|infinix|oppo|realme|vivo|oneplus|pixel|nothing|motorola|moto|zte|nubia|nokia|hmd|itel|tcl|alcatel|meizu|sony|xperia|asus|blackview|doogee|ulefone|oukitel|umidigi|cubot)([^a-z]|$)/i;

// A deal or search about a case, a screen glass or a charger names the phone
// too ("iPhone 17 üçün qab"): those must not show the phone's prices.
const ACCESSORY_STEMS = [
  "qab", "case", "kabura", "örtük", "çexol", "чехол", "şüşə", "стекл", "qoruyucu", "plyonka", "пленк",
  "kabel", "cable", "кабел", "adapter", "адаптер", "şarj", "charger", "заряд", "qulaq", "наушн", "airpods",
  "buds", "watch", "saat", "часы", "kəmər", "ремеш", "stand", "tutacaq", "держат", "powerbank", "aksesuar",
  "аксессуар", "accessor",
];

export const textWords = (text: string) => text.toLocaleLowerCase("az").split(/[^\p{L}\p{N}+]+/u).filter(Boolean);

/**
 * The text to ask phone_prices about, or null: it must name a phone brand
 * or line plus something more ("iphone" alone matches no model) and not be
 * about an accessory.
 */
export function phoneQuery(text: string | null | undefined): string | null {
  const t = (text ?? "").trim().slice(0, 200);
  if (!BRAND_WORD.test(t)) return null;
  const w = textWords(t);
  if (w.length < 2) return null;
  if (w.some((word) => ACCESSORY_STEMS.some((stem) => word.startsWith(stem)))) return null;
  return (
    t
      // "Hot 60 Pro Plus" / "Pro +" is the catalog's "Pro+", a different phone from "Pro".
      .replace(/\bpro\s*(?:\+|plus\b)/gi, "Pro+")
      // "ZTE A76" is the catalog's "ZTE Blade A76".
      .replace(/\bzte\s+(?=[av]\d)/gi, "ZTE Blade ")
  );
}

/** The storage a text names ("256GB", "12/256 GB", "1 TB"), in GB; RAM-sized numbers are ignored. */
export function storageInText(text: string | null | undefined): number | null {
  let best: number | null = null;
  for (const m of (text ?? "").matchAll(/(\d{1,4})\s?(gb|tb|гб|тб)(?![a-z])/gi)) {
    const unit = m[2]!.toLowerCase();
    const gb = Number(m[1]) * (unit === "tb" || unit === "тб" ? 1024 : 1);
    if (gb < 32) continue;
    if (best == null || gb > best) best = gb;
  }
  return best;
}

/** The RAM a text names ("8/256GB", "12GB/512GB", "4GB RAM 64GB"), in GB, else null. */
export function ramInText(text: string | null | undefined): number | null {
  const t = text ?? "";
  const pair = t.match(/\b(\d{1,2})\s?(?:gb|гб)?\s?[/+]\s?\d{2,4}(?!\d)/i);
  const alone = t.match(/\b(\d{1,2})\s?(?:gb|гб)(?![a-z])/i);
  const gb = Number((pair ?? alone)?.[1]);
  return gb >= 1 && gb <= 24 ? gb : null;
}

/** true for "NFC", false for "no NFC" / "NFC-siz", null when the text says neither. */
export function nfcInText(text: string | null | undefined): boolean | null {
  const t = text ?? "";
  if (/\bno[ -]?nfc\b|\bnfc[ -]?siz/i.test(t)) return false;
  return /\bnfc\b/i.test(t) ? true : null;
}

export function storageLabel(gb: number): string {
  return gb >= 1024 && gb % 1024 === 0 ? `${gb / 1024} TB` : `${gb} GB`;
}

const num = (v: number | string | null | undefined) => {
  const n = v == null ? NaN : Number(v);
  return Number.isFinite(n) && n > 0 ? n : null;
};

const stockRank = (s: boolean | null) => (s === false ? 1 : 0);

/** Buyable first (in stock or unknown), then by price. */
export function compareOffers(a: PhoneOffer, b: PhoneOffer): number {
  return stockRank(a.inStock) - stockRank(b.inStock) || a.price - b.price;
}

/** Adds a row's offer to its variant's stores; each store keeps its cheapest one. false = the row has no price. */
export function addOffer(
  byStore: Map<string, PhoneOffer>,
  r: Pick<
    PhonePriceRow,
    "store_name" | "store_domain" | "store_logo_url" | "price_azn" | "old_price_azn" | "in_stock" | "url" | "color" | "image_url" | "checked_at"
  > & { valid_until?: string | null; category?: string },
): boolean {
  const price = num(r.price_azn);
  if (!price) return false;
  const old = num(r.old_price_azn);
  const offer: PhoneOffer = {
    store: r.store_name,
    domain: r.store_domain,
    logoUrl: r.store_logo_url,
    price,
    oldPrice: old != null && old > price ? old : null,
    inStock: r.in_stock,
    url: r.url,
    color: r.color,
    imageUrl: r.image_url,
    checkedAt: r.checked_at,
    until: r.valid_until ?? null,
    category: r.category,
  };
  const prev = byStore.get(r.store_domain);
  if (!prev || compareOffers(offer, prev) < 0) byStore.set(r.store_domain, offer);
  return true;
}

/**
 * Rows → variants with the cheapest offer per store, or null when there is
 * nothing to compare. A parameter a store doesn't print is never guessed:
 * "Redmi 17 256GB" without RAM stays apart from 8/256, NFC from not written.
 */
export function buildComparison(
  rows: PhonePriceRow[] | null | undefined,
  text?: string | null,
): PhoneComparison | null {
  if (!rows?.length) return null;
  const wantedStorageGb = storageInText(text);

  // An iPhone has one RAM per model, and only a few stores print it.
  const ramOf = (r: PhonePriceRow) => (r.brand === "Apple" ? null : r.ram_gb);

  const byVariant = new Map<
    string,
    { storageGb: number; ramGb: number | null; nfc: boolean | null; byStore: Map<string, PhoneOffer> }
  >();
  for (const r of rows) {
    if (!num(r.price_azn)) continue;
    const ram = ramOf(r);
    const nfc = r.nfc ?? null;
    const key = `${r.storage_gb}|${ram ?? ""}${nfc == null ? "" : nfc ? "|nfc" : "|no-nfc"}`;
    if (!byVariant.has(key)) byVariant.set(key, { storageGb: r.storage_gb, ramGb: ram, nfc, byStore: new Map() });
    addOffer(byVariant.get(key)!.byStore, r);
  }
  if (byVariant.size === 0) return null;

  const variants: PhoneVariant[] = [...byVariant.entries()]
    .map(([key, v]) => ({
      key,
      storageGb: v.storageGb,
      ramGb: v.ramGb,
      nfc: v.nfc,
      label:
        (v.ramGb != null ? `${v.ramGb}/` : "") +
        storageLabel(v.storageGb) +
        (v.nfc == null ? "" : v.nfc ? " · NFC" : " · NFC-siz"),
      offers: [...v.byStore.values()].sort(compareOffers),
    }))
    .sort((a, b) => a.storageGb - b.storageGb || (a.ramGb ?? 0) - (b.ramGb ?? 0));

  const most = (list: PhoneVariant[]) =>
    list.reduce((best, v) => (v.offers.length > best.offers.length ? v : best), list[0]!);
  const wanted = wantedStorageGb != null ? variants.filter((v) => v.storageGb === wantedStorageGb) : [];
  const first = rows[0]!;
  const wantedRamGb = first.brand === "Apple" ? null : ramInText(text);
  const nfc = nfcInText(text);
  const sameRam = wanted.filter((v) => v.ramGb === wantedRamGb);
  const exact = sameRam.find((v) => v.nfc === nfc);
  // "Moto G56" when stores only sell the "Moto G56 5G": shown in search under
  // its full name, but not proven to be this text's phone.
  const sameNetwork = !/ 5G$/.test(first.model) || /\b5g\b/i.test(text ?? "");
  return {
    kind: "phone",
    brand: first.brand,
    model: first.model,
    variants,
    defaultKey: (exact ?? most(sameRam.length ? sameRam : wanted.length ? wanted : variants)).key,
    exactKey: exact && sameNetwork ? exact.key : null,
  };
}

// Stores are read once a day, at different hours: a day and a half means a
// reading was missed.
const OLD_PRICE_MS = 36 * 3_600_000;

/** The price was not read again when it should have been, it may have changed (audit C15-01). */
export function isOldPrice(o: Pick<PhoneOffer, "checkedAt">, now: number = Date.now()): boolean {
  return now - Date.parse(o.checkedAt) > OLD_PRICE_MS;
}

/** Cheapest buyable offer (in stock or stock unknown), else null; one with an old price only when there is no other. */
export function cheapestBuyable(v: PriceVariant, now: number = Date.now()): PhoneOffer | null {
  const buyable = v.offers.filter((o) => o.inStock !== false);
  return buyable.find((o) => !isOldPrice(o, now)) ?? buyable[0] ?? null;
}

/** Highest minus lowest buyable price, or 0. */
export function priceSpread(v: PriceVariant): number {
  const buyable = v.offers.filter((o) => o.inStock !== false).map((o) => o.price);
  if (buyable.length < 2) return 0;
  return Math.round((Math.max(...buyable) - Math.min(...buyable)) * 100) / 100;
}

/** "kontakt.az" for "https://www.kontakt.az/…" — to leave the deal's own store out of "Başqa mağazalarda". */
export function bareHost(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    return new URL(url).hostname.replace(/^www\./, "").toLowerCase();
  } catch {
    return null;
  }
}
