// Copied from dropy-aqreqator apps/mobile/src/lib/format-price.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// campaigns.price / old_price are numeric columns: PostgREST sends them as JSON
// numbers (14.99, 25), not strings — a string-only version crashed the whole
// feed in the 1.0.2 TestFlight build (2026-10-27). Only store self-service campaigns (and
// affiliate ones) fill them; scraped campaigns keep their prices in
// discount_label/description instead.
export function formatPrice(value: string | number | null | undefined): string | undefined {
  if (value == null) return undefined;
  const text = String(value).trim();
  if (text === "") return undefined;
  if (/[^\d.,\s]/.test(text)) return text;
  const n = Number(text.replace(/\s/g, "").replace(",", "."));
  if (!Number.isFinite(n) || n <= 0) return undefined;
  // Thousands space so 4+ digit prices read at a glance: "2 399.99 ₼" (2026-10-29).
  const [whole, fraction] = (Number.isInteger(n) ? String(n) : n.toFixed(2)).split(".");
  return `${whole!.replace(/\B(?=(\d{3})+(?!\d))/g, " ")}${fraction ? `.${fraction}` : ""} ₼`;
}
