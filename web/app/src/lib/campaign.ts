// The deal model the site works with, mapped from the same rows the app reads
// (dropy-aqreqator apps/mobile/src/hooks/use-campaigns.ts: feedSelect,
// campaignSelect, mapCampaignRow). Keep the selects in step with the app so
// api.dropy.az serves the site and the app one cached feed.
import { formatPrice } from "./format-price";
import { resolveDiscountPercent } from "./discount-percent";
import { translate } from "../i18n/translate";
import type { Lang } from "../i18n/lang";

export type StoreRef = { slug: string; name: string; short: string; partner: boolean; logoUrl?: string };

export type Campaign = {
  id: string;
  title: string;
  description: string;
  discount: number;
  discountLabel?: string;
  storeSlug: string;
  store?: StoreRef;
  category: string;
  subcategorySlug?: string;
  startsAt: string;
  endsAt: string;
  endDateEstimated: boolean;
  locations: string[];
  source: string;
  featured: boolean;
  price?: string;
  oldPrice?: string;
  priceValue?: number;
  createdAt?: string;
  imageUrl?: string;
  imageUrls?: string[];
  affiliate: boolean;
};

export type CampaignRow = {
  id: string;
  title: string;
  description?: string | null;
  discount_type: "percent" | "amount" | "bogo" | "gift";
  discount_value: string | null;
  discount_label: string | null;
  price: number | string | null;
  old_price: number | string | null;
  start_date: string;
  end_date: string;
  end_date_estimated: boolean;
  is_featured: boolean;
  source_type: "manual" | "scrape" | "vision_ai" | "api" | "affiliate";
  source_url: string | null;
  image_url: string | null;
  image_urls?: string[] | null;
  created_at?: string | null;
  stores: { slug: string; name: string; short_name: string; is_partner: boolean; logo_url: string | null } | null;
  categories: { slug: string } | null;
  subcategories: { slug: string } | null;
  campaign_locations: { label: string; lat: number | null; lng: number | null }[];
};

/** The app's home-feed columns (feedSelect), byte for byte, so the edge cache key is shared. */
export function feedSelect(): string {
  return `
    id, title, discount_type, discount_value, discount_label,
    price, old_price, start_date, end_date, end_date_estimated, is_featured, source_type, source_url, image_url, image_urls, created_at,
    stores ( slug, name, short_name, is_partner, logo_url ),
    categories ( slug ),
    subcategories ( slug ),
    campaign_locations ( label, lat, lng )
  `;
}

/** One deal's page: the feed columns plus the description and the full gallery. */
export function detailSelect(): string {
  return `
    id, title, description, discount_type, discount_value, discount_label,
    price, old_price, start_date, end_date, end_date_estimated, is_featured, source_type, source_url, status, image_url, image_urls, created_at,
    stores ( slug, name, short_name, is_partner, logo_url ),
    categories ( slug ),
    subcategories ( slug ),
    campaign_locations ( label, lat, lng )
  `;
}

function priceNumber(raw: CampaignRow["price"]): number | undefined {
  if (raw == null || raw === "") return undefined;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : undefined;
}

export function mapCampaignRow(row: CampaignRow): Campaign {
  return {
    id: row.id,
    title: row.title,
    description: row.description ?? "",
    discount: row.discount_type === "percent" ? Number(row.discount_value ?? 0) : 0,
    discountLabel: row.discount_label ?? undefined,
    storeSlug: row.stores?.slug ?? "",
    store: row.stores
      ? { slug: row.stores.slug, name: row.stores.name, short: row.stores.short_name, partner: row.stores.is_partner, logoUrl: row.stores.logo_url ?? undefined }
      : undefined,
    category: row.categories?.slug ?? "",
    subcategorySlug: row.subcategories?.slug,
    startsAt: row.start_date,
    endsAt: row.end_date,
    endDateEstimated: row.end_date_estimated,
    locations: (row.campaign_locations ?? []).map((l) => l.label),
    source: row.source_url ?? "",
    featured: row.is_featured,
    price: formatPrice(row.price),
    oldPrice: formatPrice(row.old_price),
    priceValue: priceNumber(row.price),
    createdAt: row.created_at ?? undefined,
    // Same rule as the app: a one-photo gallery is the large copy of the cover.
    imageUrl: (row.image_urls?.length === 1 ? row.image_urls[0] : row.image_url) ?? undefined,
    imageUrls: row.image_urls && row.image_urls.length > 0 ? row.image_urls : undefined,
    affiliate: row.source_type === "affiliate",
  };
}

const DAY = 86_400_000;

export const isExpired = (c: Pick<Campaign, "endsAt">, now: number = Date.now()) => Date.parse(c.endsAt) < now;

/** The app's "Bitmək üzrə" window: a real (not estimated) end date within 7 days. */
export function endingSoon(c: Pick<Campaign, "endsAt" | "endDateEstimated">, now: number = Date.now()): boolean {
  if (c.endDateEstimated) return false;
  const ms = Date.parse(c.endsAt) - now;
  return ms > 0 && ms < 7 * DAY;
}

/** "5 saat qalıb", "3 gün qalıb", "Bitib"; null for an estimated end date (the app shows none either). */
export function timeLeft(c: Pick<Campaign, "endsAt" | "endDateEstimated">, now: number = Date.now(), lang: Lang = "az"): string | null {
  if (c.endDateEstimated) return null;
  const ms = Date.parse(c.endsAt) - now;
  if (ms <= 0) return translate(lang, "left.ended");
  const hours = Math.floor(ms / 3_600_000);
  if (hours < 24) return translate(lang, "left.hours", { n: Math.max(1, hours) });
  return translate(lang, "left.days", { n: Math.floor(hours / 24) });
}

const MONTHS: Record<Lang, string[]> = {
  az: ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avqust", "sentyabr", "oktyabr", "noyabr", "dekabr"],
  ru: ["января", "февраля", "марта", "апреля", "мая", "июня", "июля", "августа", "сентября", "октября", "ноября", "декабря"],
  en: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
};

/** "28 dekabr 2026" in Baku time (UTC+4), like the app. */
export function formatDate(v: string, lang: Lang = "az"): string {
  const baku = new Date(new Date(v).getTime() + 4 * 3_600_000);
  return `${baku.getUTCDate()} ${MONTHS[lang][baku.getUTCMonth()]} ${baku.getUTCFullYear()}`;
}

/** The badge text the app shows: "-30%", or the store's own label ("3 al 2 ödə"). */
export function discountText(c: Pick<Campaign, "discount" | "discountLabel">): string | null {
  const fromLabel = resolveDiscountPercent(c.discountLabel);
  if (fromLabel !== undefined) return `-${fromLabel}%`;
  if (c.discountLabel) return c.discountLabel;
  return c.discount > 0 ? `-${c.discount}%` : null;
}

/** The percent used for filtering and "Ən böyük endirimlər": stored, or recovered from a price-pair label. */
export function discountPercent(c: Pick<Campaign, "discount" | "discountLabel">): number {
  return c.discount > 0 ? c.discount : resolveDiscountPercent(c.discountLabel) ?? 0;
}
