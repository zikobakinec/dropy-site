// Store logos in the marquee: many sources are tiny favicons that look blurry
// at chip size. The image proxy never enlarges (`we`), so naturalWidth is the
// real resolution; anything under MIN_LOGO_PX (or failing to load) becomes a
// monogram tile in brand colours instead.
export const MIN_LOGO_PX = 64;

export function initials(name: string): string {
  return name
    .split(/[\s.\-_]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase("az"))
    .join("");
}

/** Stable coral / teal / navy pick per store name, so a store keeps its colour. */
export function monogramTone(name: string): "coral" | "teal" | "navy" {
  let h = 0;
  for (const ch of name) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return (["coral", "teal", "navy"] as const)[h % 3]!;
}

export function isSharpEnough(naturalWidth: number): boolean {
  return naturalWidth >= MIN_LOGO_PX;
}

function toMonogram(img: HTMLImageElement): void {
  const name = img.closest(".store-chip")?.querySelector("span")?.textContent?.trim() ?? "";
  const tile = document.createElement("span");
  tile.className = `store-initials tone-${monogramTone(name)}`;
  tile.textContent = initials(name);
  img.replaceWith(tile);
}

export function initLogos(root: ParentNode = document): void {
  root.querySelectorAll<HTMLImageElement>(".store-chip img").forEach((img) => {
    const check = () => {
      if (!isSharpEnough(img.naturalWidth)) toMonogram(img);
    };
    if (img.complete && img.naturalWidth) check();
    else {
      img.addEventListener("load", check, { once: true });
      img.addEventListener("error", () => toMonogram(img), { once: true });
    }
  });
}
