// Copied from dropy-aqreqator apps/mobile/src/lib/money-input.ts so the site lists, sorts and
// searches exactly like the app. Keep the two in step when one changes.

// Reading a typed amount of manats (code review 2026-12-16): "1,500" was
// read as 1.5 ₼, because a comma was always taken for the decimal point.
// A manat has 2 decimals (qəpik), so:
//   * 1–2 digits after the last separator: decimals  ("24,99", "12.5", "1.500,50")
//   * exactly 3 digits after it: thousands           ("1,500", "1.500", "12 345")
//   * anything else ("1,5000", "1,50,0", "abc"): not an amount
// A separator at the very end ("25,", half typed) is ignored. Spaces, "₼",
// "AZN" and "manat" are dropped. The same rule runs on the server
// (supabase/functions/_shared/money-input.ts) and in admin.

export function parseMoneyInput(raw: string): number | null {
  let s = raw.replace(/[\s\u00a0\u20bc]|azn|manat/gi, "").replace(/[.,]$/, "");
  if (!/^\d+([.,]\d+)*$/.test(s)) return null;
  const last = Math.max(s.lastIndexOf("."), s.lastIndexOf(","));
  let decimals = "";
  if (last >= 0) {
    const tail = s.slice(last + 1);
    const head = s.slice(0, last);
    const decimal = tail.length <= 2 || (tail.length === 3 && /^0+$/.test(head));
    if (decimal) {
      // the decimal mark is used once, and not as a thousands mark too
      if (head.includes(s[last]!)) return null;
      decimals = tail;
      s = head;
    }
  }
  const groups = s.split(/[.,]/);
  if (groups.length > 1) {
    if (new Set(s.replace(/\d/g, "")).size > 1) return null; // "1.500,000"
    if (groups[0]!.length > 3 || groups.slice(1).some((g) => g.length !== 3)) return null;
  }
  const n = Number(groups.join("") + (decimals ? `.${decimals}` : ""));
  return Number.isFinite(n) ? n : null;
}
