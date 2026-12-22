import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { shareUrl } from "./links";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");

describe("what a chat and a search engine see", () => {
  it("a deal is shared by its page with a picture (A6-02)", () => {
    expect(shareUrl("abc")).toBe("https://dropy.az/a/k/abc/");
  });

  // A6-03: the home page sends everyone to /app/, which was an empty frame.
  it("the site's own page has an address, a picture and text before any script runs", () => {
    const html = read("../../index.html");
    expect(html).toContain('<link rel="canonical" href="https://dropy.az/" />');
    for (const tag of ["og:title", "og:description", "og:url", "og:image", "twitter:card"]) expect(html).toMatch(new RegExp(`(property|name)="${tag}" content="[^"]+"`));
    const root = /<div id="root">([\s\S]*?)<\/div>\s*<noscript>/.exec(html)![1]!;
    expect(root).toMatch(/<h1[^>]*>[^<]{20,}<\/h1>/);
    expect(root.replace(/<[^>]+>/g, " ").split(/[.!?]\s/).length).toBeGreaterThanOrEqual(3);
    for (const link of ["/endirimler/", "/magazalar/", "/yukle/"]) expect(root).toContain(`href="${link}"`);
  });
});
