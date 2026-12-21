import { useEffect } from "react";
import { useT } from "../i18n";

/** Sets document.title; null = the site's default title. */
export function usePageTitle(title: string | null) {
  const { t } = useT();
  const fallback = t("title.default");
  useEffect(() => {
    document.title = title ? `${title} | Dropy.az` : fallback;
  }, [title, fallback]);
}
