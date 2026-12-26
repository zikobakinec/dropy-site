// Copied from dropy-aqreqator apps/mobile/src/lib/device-compare.ts so the site compares
// exactly like the app. Keep the two in step when one changes.

// "Harada ucuzdur" for everything but phones: tablets, smartwatches and
// computers (owner 2026-12-22), then all electronics, market goods, perfume
// and cosmetics (owner 2026-12-26). Which cards are one product is decided on
// our side (services/ingestion/src/price-catalog/device-catalog.ts and
// goods/plan.ts); the product_prices RPC (migrations 0189, 0210) returns
// every version of one model with every store's price. This file decides
// whether a text or a deal is worth asking about and turns the rows into the
// comparison the screens show.
import {
  addOffer,
  phoneQuery,
  compareOffers,
  textWords,
  type PhoneOffer,
  type PriceComparison,
  type PriceVariant,
} from "./phone-compare";

const GOODS = ["electronics", "market", "beauty"] as const;
export type CompareCategory = "tablet" | "watch" | "computer" | (typeof GOODS)[number];

/** One row of the product_prices RPC. */
export type DevicePriceRow = {
  product_key: string;
  /** The version the deal, the text or the key means; the others are its model's other versions. */
  asked: boolean;
  category: CompareCategory;
  brand: string;
  model: string;
  /** "8/256 GB · Wi-Fi", "42 mm · GPS · Aluminium · Sport Band", "" when there is one version. */
  variant: string;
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
  /** The last day of a leaflet's price (since 0210). */
  valid_until?: string | null;
};

const DEVICE_STEMS = [
  "ipad", "macbook", "imac", "planşet", "planset", "tablet", "matepad", "watch", "saat", "smartsaat", "smartwatch", "notbuk", "noutbuk",
  "notebook", "laptop", "monoblok", "планшет", "ноутбук", "часы",
  // computer lines
  "vivobook", "zenbook", "expertbook", "ideapad", "ideacentre", "thinkpad", "thinkbook", "thinkcentre", "omnibook", "elitebook", "probook",
  "pavilion", "victus", "aspire", "predator", "xpad", "xband", "magicbook", "kompüter", "komputer", "компьютер",
  // brands that make watches
  "mibro", "haylou", "wonlex", "euroacs", "keqiwear",
];
const DEVICE_WORDS = /^(?:(?:tab|pad|band|book|xw)\d*|mac|loq|legion|yoga|nitro|swift|omen|tuf|hp|acer|asus|msi|dell|lenovo|gigabyte|razer)$/;
const NOT_DEVICES = ["zenfone", "phone"];

/** A strap or a case for the device names the device too. */
const FOR_THE_DEVICE = ["qab", "kabura", "örtük", "çexol", "чехол", "şüşə", "стекл", "qoruyucu", "plyonka", "пленк", "çanta", "сумк", "ремеш", "kabel", "adapter", "şarj", "charger", "klaviatura", "stend"];

/** Names a tablet, a smartwatch or a computer; "iPad qab" does too. */
export function namesDevice(text: string | null | undefined): boolean {
  const w = textWords(text ?? "");
  return !w.some((x) => NOT_DEVICES.includes(x)) && w.some((x) => DEVICE_WORDS.test(x) || DEVICE_STEMS.some((s) => x.startsWith(s)));
}

const DEVICE_SHELVES = ["smart-saat", "elektronika-komputer", "elektronika-planshet"];

/**
 * A Dropy deal worth asking product_prices about: by its shelf, or by its
 * title when it is filed elsewhere. Which product it is, the server knows
 * (price_product_deals); a case for a tablet simply has none.
 */
export function isDeviceDeal(shelf: string | null | undefined, title: string): boolean {
  return DEVICE_SHELVES.includes(shelf ?? "") || namesDevice(title);
}

const COMPARED_CATEGORIES = ["elektronika", "meiset-texnikasi", "market", "gozellik"];

/** A deal that may have a price at another store: the shelves whose stores we read, and a device filed elsewhere. */
export function isComparedDeal(category: string, shelf: string | null | undefined, title: string): boolean {
  return COMPARED_CATEGORIES.includes(category) || isDeviceDeal(shelf, title);
}

/** The search text to ask product_prices about, or null when it is about something else (a phone, a case, a dress). */
export function deviceQuery(text: string | null | undefined): string | null {
  const t = (text ?? "").trim().slice(0, 200);
  const w = textWords(t);
  if (!w.length || w.some((x) => FOR_THE_DEVICE.some((s) => x.startsWith(s)))) return null;
  if (namesDevice(t)) return t;
  if (phoneQuery(t)) return null;
  // A maker's code on its own: "15-fd1131ci", "82VG00YQRK", "NX.DT8ER.001".
  const code = w.some((x) => x.length >= 5 && /\p{L}/u.test(x) && /\d/.test(x) && !/^\d+(?:gb|tb|ml|kg|qr|sm|mm|ədəd)$/.test(x));
  return code ? t : null;
}

const cheapest = (v: PriceVariant) => Math.min(...v.offers.map((o) => o.price));

/** Rows → versions with the cheapest offer per store, or null when there is nothing. */
export function buildDeviceComparison(rows: DevicePriceRow[] | null | undefined): PriceComparison | null {
  if (!rows?.length) return null;
  const byKey = new Map<string, { label: string; byStore: Map<string, PhoneOffer> }>();
  for (const r of rows) {
    const v = byKey.get(r.product_key) ?? { label: r.variant, byStore: new Map<string, PhoneOffer>() };
    if (addOffer(v.byStore, r)) byKey.set(r.product_key, v);
  }
  const variants: PriceVariant[] = [...byKey.entries()]
    .map(([key, v]) => ({ key, label: v.label, offers: [...v.byStore.values()].sort(compareOffers) }))
    .sort((a, b) => cheapest(a) - cheapest(b));
  if (!variants.length) return null;
  const asked = rows.find((r) => r.asked && byKey.has(r.product_key))?.product_key ?? null;
  return {
    kind: (GOODS as readonly string[]).includes(rows[0]!.category) ? "goods" : "device",
    brand: rows[0]!.brand,
    model: rows[0]!.model,
    variants,
    defaultKey: asked ?? variants[0]!.key,
    exactKey: asked,
  };
}

/**
 * What tells the versions apart, for the version buttons: "GPS · Aluminium"
 * that every version shares is left out ("42 mm · Sport Band" / "46 mm ·
 * Sport Loop"). The full label is shown under the model's name.
 */
export function shortLabels(variants: PriceVariant[]): Map<string, string> {
  const parts = variants.map((v) => v.label.split(" · ").filter(Boolean));
  const shared = variants.length > 1 ? parts[0]!.filter((p) => parts.every((list) => list.includes(p))) : [];
  return new Map(
    variants.map((v, i) => [v.key, parts[i]!.filter((p) => !shared.includes(p)).join(" · ") || v.label]),
  );
}
