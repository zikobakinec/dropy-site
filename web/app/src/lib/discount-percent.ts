// Copied from dropy-aqreqator apps/mobile/src/lib/discount-percent.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// Several scraped campaigns only carry an amount-off "259 ₼ → 199 ₼" style
// discount_label (discount_type "amount", no stored percent) — shown verbatim
// in a small badge, this style truncates to something like "259 ₼ → 19…"
// which reads as broken. A short "-N%" always fits and is what a shopper
// scanning a compact grid actually wants; this recovers it from the label's
// own before/after prices when no percent was stored directly.
// Real bug (screenshot, 2026-09-15): Bake&Roll's own scraped labels spell
// the currency as text ("141.00 AZN → 99.00 AZN"), not the ₼ symbol — this
// regex only accepted ₼, so the badge fell back to showing the raw,
// truncated label instead of a clean "-30%". The ingestion side's own
// discount-from-description.ts already accepts both (`(?:₼|AZN)?`) — this
// just brings the mobile-side recovery back in sync with it.
//
// Real bug (screenshot, 2026-09-20): iSpace's real labels are 4+-digit
// prices with a space every 3 digits ("2 199 ₼ → 699 ₼") — the old
// `[\d.,]+` capture group doesn't include space at all, so it only ever
// captured the leading "2" and the whole regex then failed to match past
// it (nothing let it skip the rest of "199" before the arrow), leaving
// every iSpace campaign with no percent badge at all while every other
// store's (usually sub-1000, unseparated) prices worked fine. Mirrors the
// same three-self-contained-alternatives fix already applied on the
// ingestion side (discount-from-description.ts) for the identical bug
// class there, including the European period-thousands/comma-decimal
// format (mgstore.az) in case a label like that ever reaches this badge.
const PRICE = String.raw`(?:\d{1,3}(?:[ \xa0]\d{3})+(?:[.,]\d+)?|\d{1,3}(?:\.\d{3})+(?:,\d+)?|\d+(?:[.,]\d+)?)`;
const PRICE_PAIR_RE = new RegExp(String.raw`^\s*(${PRICE})\s*(?:₼|azn)?\s*→\s*(${PRICE})\s*(?:₼|azn)?\s*$`, "i");

function toNumber(s: string): number {
  const cleaned = s.replace(/[ \xa0]/g, "");
  if (cleaned.includes(".") && /,\d+$/.test(cleaned)) {
    return Number(cleaned.replace(/\./g, "").replace(",", "."));
  }
  return Number(cleaned.replace(",", "."));
}

export function discountPercentFromLabel(label: string): number | undefined {
  const match = label.match(PRICE_PAIR_RE);
  if (!match || !match[1] || !match[2]) return undefined;
  const oldPrice = toNumber(match[1]);
  const newPrice = toNumber(match[2]);
  if (!Number.isFinite(oldPrice) || !Number.isFinite(newPrice) || oldPrice <= 0 || newPrice < 0 || newPrice > oldPrice) {
    return undefined;
  }
  return Math.round(((oldPrice - newPrice) / oldPrice) * 100);
}

// Only recovers a percent from a price-pair label — deliberately ignores a
// campaign's separately-stored `discount` number. Some real campaigns (e.g.
// a bogo "İkinci pizza 1 qəpiyə") carry a non-zero `discount` alongside a
// genuinely descriptive discountLabel meant to be shown verbatim; preferring
// the raw number there would silently replace "2-ci 1 ₼-ə" with a
// meaningless "-45%". A label that isn't a price pair is left untouched.
export function resolveDiscountPercent(discountLabel?: string): number | undefined {
  return discountLabel ? discountPercentFromLabel(discountLabel) : undefined;
}
