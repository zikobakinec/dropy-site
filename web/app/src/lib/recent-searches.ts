// Copied from dropy-aqreqator apps/mobile/src/lib/recent-searches.ts.
/** Words typed before, the newest first, each once. */
export const KEEP_RECENT = 10;
export function addRecent(list: string[], term: string): string[] {
  const t = term.trim().replace(/\s+/g, " ").slice(0, 60);
  if (t.length < 2) return list;
  const same = (a: string) => a.toLocaleLowerCase("az") === t.toLocaleLowerCase("az");
  return [t, ...list.filter((x) => !same(x))].slice(0, KEEP_RECENT);
}
