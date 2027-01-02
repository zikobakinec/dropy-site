// A store whose deals have all ended keeps its place in Google when people look
// for it or when it had enough deals: its page then lists the last ones, clearly
// marked as ended (SEO audit 2026-12-23, issue 8 and 4.6: /magaza/decoliv/ had
// 22 clicks a month and turned to noindex the day its sale ended).
import { percentOf, pricesOf } from "./generate.mjs";

export const PAST_MIN = 10;
export const PAST_KEEP_DAYS = 120;
const PAST_TOP = 24;

/** What is remembered of a live store for the day its deals end. */
export function pastStore(store, now = new Date()) {
  const ends = store.items.filter((c) => c.end_date && !c.end_date_estimated).map((c) => c.end_date).sort();
  return {
    name: store.name,
    seen: now.toISOString(),
    ...(ends.length ? { end: ends.at(-1) } : {}),
    total: store.items.length,
    items: [...store.items]
      .filter((c) => pricesOf(c))
      .sort((a, b) => percentOf(b) - percentOf(a))
      .slice(0, PAST_TOP)
      .map((c) => ({ title: c.title, price: pricesOf(c).newPrice, old_price: pricesOf(c).oldPrice, discount_type: c.discount_type, discount_value: c.discount_value, discount_label: c.discount_label, image_url: c.image_url })),
  };
}

/** The remembered store when its page is still worth showing, else null. */
export function usefulPast(last, now = new Date()) {
  if (!last || last.total < PAST_MIN || last.items.length < PAST_MIN) return null;
  return now.getTime() - Date.parse(last.seen) < PAST_KEEP_DAYS * 24 * 3600_000 ? last : null;
}

/** The day the store itself gave as the end, once it has passed; else null: then we only know when we last saw the deals. */
export function pastEnd(last, now = new Date()) {
  return last.end && Date.parse(last.end) < now.getTime() ? last.end : null;
}
