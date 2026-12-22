import { APP_STORE_URL, PLAY_URL } from "../lib/links";
import { useT } from "../i18n";
import { usage } from "../lib/usage";

// Same marks as the landing's store buttons (web/index.html).
const APPLE = "M16.37 12.6c-.02-2.2 1.8-3.26 1.88-3.31-1.03-1.5-2.62-1.7-3.18-1.73-1.35-.14-2.65.8-3.33.8-.7 0-1.75-.78-2.88-.76-1.48.02-2.85.86-3.61 2.18-1.54 2.67-.39 6.62 1.1 8.79.74 1.06 1.6 2.25 2.74 2.2 1.1-.04 1.52-.71 2.85-.71 1.33 0 1.7.71 2.87.69 1.19-.02 1.94-1.07 2.66-2.14.84-1.23 1.19-2.42 1.2-2.48-.03-.01-2.3-.88-2.3-3.53zM14.2 6.15c.6-.74 1.01-1.75.9-2.77-.87.04-1.94.58-2.56 1.31-.56.65-1.05 1.69-.92 2.69.97.07 1.97-.49 2.58-1.23z";
const PLAY = "M3.6 2.2a1.5 1.5 0 0 0-.6 1.25v17.1c0 .52.23.98.6 1.25l9.6-9.8-9.6-9.8zm10.65 8.73 2.7-2.76L5.43 1.55l8.82 9.38zm0 2.14-8.82 9.38 11.52-6.62-2.7-2.76zm6.1-2.34-2.47-1.42-2.95 3.02 2.95 3.02 2.47-1.42c.78-.45.78-1.75 0-2.2z";

export function StoreBadges({ dark = false }: { dark?: boolean }) {
  const cls = dark ? "store-badge dark" : "store-badge";
  const { t } = useT();
  return (
    <>
      <a className={cls} href={APP_STORE_URL} rel="noopener" target="_blank" onClick={() => usage.download("ios")}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={APPLE} /></svg>
        <span><small>{t("app.badge")}</small>App Store</span>
      </a>
      <a className={cls} href={PLAY_URL} rel="noopener" target="_blank" onClick={() => usage.download("android")}>
        <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d={PLAY} /></svg>
        <span><small>{t("app.badge")}</small>Google Play</span>
      </a>
    </>
  );
}
