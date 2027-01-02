// When did a page really change? (SEO audit 2026-12-23, issue 17: Google uses
// <lastmod> only while it is true, and ours said "today" for every store page.)
// A short signature of each page's own content is remembered (fresh.json, in the
// locked state file); the date moves only when the signature does.
import { createHash } from "node:crypto";

/** The part of a page that counts: without the menu, the footer, the "checked on" dates and the related deals. */
export function signature(html) {
  const title = html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? "";
  const main = (html.match(/<main\b[^>]*>([\s\S]*?)<\/main>/)?.[1] ?? html)
    .replace(/<p class="season-bar">[\s\S]*?<\/p>/g, "")
    .replace(/<section class="app-banner">[\s\S]*?<\/section>/g, "")
    .replace(/<script[\s\S]*?<\/script>/g, "")
    .replace(/<h2>(?:Oxşar endirimlər|Oxşar aktiv endirimlər|Digər kateqoriyalar|Digər marketlərin endirim jurnalları)<\/h2>[\s\S]*$/, "")
    .replace(/Qiymət [^<·]*? yoxlanılıb ·/g, "")
    .replace(/Qiymətlər son dəfə [^<.]*? yoxlanılıb\./g, "")
    .replace(/\(son yenilənmə: [^)]*\)/g, "")
    .replace(/Yenilənib: [^<.]*/g, "")
    .replace(/\s+/g, " ");
  return createHash("sha256").update(title).update("\n").update(main).digest("base64url").slice(0, 8);
}

/**
 * pages = [{ path, html, first }]: `first` is the date of a page seen for the
 * first time. Returns the dates, what changed since the last run and the
 * memory for the next one. A page that left the list counts as changed once:
 * search engines should look at it again.
 */
export function freshness(pages, memory, day) {
  const next = {};
  const changed = [];
  for (const { path, html, first = day } of pages) {
    const sig = signature(html);
    const old = memory[path];
    next[path] = old && old[0] === sig ? old : [sig, old ? day : first];
    if (!old || old[0] !== sig) changed.push(path);
  }
  for (const path of Object.keys(memory)) if (!next[path]) changed.push(path);
  return { memory: next, changed, lastmod: (path) => next[path]?.[1] ?? day };
}
