import useEmblaCarousel from "embla-carousel-react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useT } from "../i18n";

/** A horizontal row (Embla): drag/swipe, trackpad, and arrow buttons rendered by the caller's header. */
export function useRow() {
  const [ref, api] = useEmblaCarousel({ align: "start", containScroll: "trimSnaps", slidesToScroll: "auto", dragFree: false });
  const [can, setCan] = useState({ prev: false, next: false });
  const sync = useCallback(() => api && setCan({ prev: api.canScrollPrev(), next: api.canScrollNext() }), [api]);
  useEffect(() => {
    if (!api) return;
    sync();
    api.on("select", sync).on("reInit", sync);
    return () => {
      api.off("select", sync).off("reInit", sync);
    };
  }, [api, sync]);
  return { ref, prev: () => api?.scrollPrev(), next: () => api?.scrollNext(), can };
}

export function RowArrows({ row, label }: { row: ReturnType<typeof useRow>; label: string }) {
  const { t } = useT();
  return (
    <>
      <button type="button" className="icon-btn" onClick={row.prev} disabled={!row.can.prev} aria-label={t("row.prev", { label })}>
        <ChevronLeft aria-hidden="true" />
      </button>
      <button type="button" className="icon-btn" onClick={row.next} disabled={!row.can.next} aria-label={t("row.next", { label })}>
        <ChevronRight aria-hidden="true" />
      </button>
    </>
  );
}

export function RowTrack({ row, children, featured }: { row: ReturnType<typeof useRow>; children: ReactNode[]; featured?: boolean }) {
  return (
    <div className={featured ? "carousel carousel-featured" : "carousel"}>
      <div className="carousel-viewport" ref={row.ref}>
        <ul className="carousel-track" style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {children.map((child, i) => (
            <li className="carousel-slide" key={i}>
              {child}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
