// What the site shows of a store's price: where it opens and how old it is.
import { translate } from "../i18n/translate";
import type { Lang } from "../i18n/lang";
import { formatDate } from "./campaign";
import { isOldPrice, type PhoneOffer } from "./phone-compare";
import { withUtm } from "./utm";

const DEAL = "deal:";
/** The utm_campaign of a link that leaves from a comparison: no store of ours stands behind it. */
const CAMPAIGN = "qiymet-muqayisesi";

/**
 * Where a store's price opens. A Dropy deal has its own page; a market's or a
 * perfumery's may be a catalog product, which only the product page can tell;
 * anything else is the store's own page.
 */
export function offerTarget(o: { url: string; category?: string }): { deal: string } | { product: string } | { href: string } {
  if (!o.url.startsWith(DEAL)) return { href: withUtm(o.url, CAMPAIGN) };
  return o.category === "market" || o.category === "beauty" ? { product: o.url } : { deal: o.url.slice(DEAL.length) };
}

/** "deal:<id>" → the id, anything else → null. */
export const dealIdOf = (url: string | null | undefined) => (url?.startsWith(DEAL) ? url.slice(DEAL.length) : null);

const BAKU_MS = 4 * 3_600_000;
const bakuDay = (ms: number) => Math.floor((ms + BAKU_MS) / 86_400_000);

// "6 yanvaradək": the ending follows the vowels of the month, so the words are written out (as in the app).
const UNTIL_AZ = ["yanvaradək", "fevraladək", "martadək", "aprelədək", "mayadək", "iyunadək", "iyuladək", "avqustadək", "sentyabradək", "oktyabradək", "noyabradək", "dekabradək"];

/** The last day of a leaflet's price in Baku time: "6 yanvaradək", "до 6 января", "until 6 January". */
export function untilDate(iso: string, lang: Lang): string {
  const baku = new Date(Date.parse(iso) + BAKU_MS);
  if (lang === "az") return `${baku.getUTCDate()} ${UNTIL_AZ[baku.getUTCMonth()]}`;
  return `${lang === "ru" ? "до" : "until"} ${formatDate(iso, lang).replace(/ \d{4}$/, "")}`;
}

/** "Bu gün yoxlanılıb", "Kataloq qiyməti · 6 yanvaradək", … */
export function checkedText(o: PhoneOffer, lang: Lang, now: number = Date.now()): string {
  if (o.until) return translate(lang, "compare.leafletPrice", { until: untilDate(o.until, lang) });
  const days = bakuDay(now) - bakuDay(Date.parse(o.checkedAt));
  if (days <= 0) return translate(lang, "compare.checkedToday");
  const old = isOldPrice(o, now);
  if (!old && days === 1) return translate(lang, "compare.checkedYesterday");
  return translate(lang, old ? "compare.checkedOld" : "compare.checkedOn", { date: formatDate(o.checkedAt, lang) });
}
