import { useEffect, useRef } from "react";

/**
 * Loads the next page by itself when the list's end comes near (owner,
 * 2026-12-21: no "Daha çox göstər" button, scrolling down opens more).
 * Renders a small sentinel; `onMore` fires once it is within ~1.5 screens.
 */
export function LoadMore({ onMore, busy = false }: { onMore: () => void; busy?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const cb = useRef(onMore);
  cb.current = onMore;
  useEffect(() => {
    const el = ref.current;
    if (!el || busy) return;
    if (typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && cb.current(), { rootMargin: "1200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, [busy]);
  return (
    <div ref={ref} className="more-row" aria-hidden="true">
      {busy && <span className="spinner" />}
    </div>
  );
}
