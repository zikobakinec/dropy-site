import { useState } from "react";
import { thumbUrl } from "../lib/image-url";

/** The store's own logo as it comes in the data; its initials when there is none or it fails to load. */
export function StoreLogo({ name, url, size = 40 }: { name: string; url?: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  const style = { "--s": `${size / 16}rem` } as React.CSSProperties;
  if (url && !failed)
    return (
      <span className="logo" style={style}>
        <img src={thumbUrl(url, "logo")} alt="" width={size} height={size} loading="lazy" decoding="async" onError={() => setFailed(true)} />
      </span>
    );
  const initials = name
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toLocaleUpperCase("az"))
    .join("");
  const tone = [...name].reduce((n, ch) => n + ch.charCodeAt(0), 0) % 3;
  return (
    <span className={`logo initials tone-${tone}`} style={style} aria-hidden="true">
      {initials || "?"}
    </span>
  );
}
