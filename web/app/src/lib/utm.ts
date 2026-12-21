// Adapted from dropy-aqreqator apps/mobile/src/lib/utm.ts: same tags, but
// utm_medium=web so the stores can tell site visits from app visits.

// UTM tags on the links Dropy.az sends people to (2026-10-29), so a store sees
// "dropy.az" as the source in its own analytics. Only http(s) pages get them
// (tel:, wa.me calls and the like are left alone), and a link that already
// carries any utm_* keeps exactly what the store wrote.
export function withUtm(url: string, storeSlug: string): string {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url;
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return url;
  if (parsed.hostname === "wa.me") return url;
  for (const key of parsed.searchParams.keys()) {
    if (key.toLowerCase().startsWith("utm_")) return url;
  }
  parsed.searchParams.set("utm_source", "dropy.az");
  parsed.searchParams.set("utm_medium", "web");
  parsed.searchParams.set("utm_campaign", storeSlug);
  return parsed.toString();
}
