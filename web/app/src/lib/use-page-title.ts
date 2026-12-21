import { useEffect } from "react";

/** Sets document.title; null = the site's default title. */
export function usePageTitle(title: string | null) {
  useEffect(() => {
    document.title = title ? `${title} | Dropy.az` : "Dropy.az — Azərbaycandakı endirimlər";
  }, [title]);
}
