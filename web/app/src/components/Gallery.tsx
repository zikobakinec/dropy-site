import useEmblaCarousel from "embla-carousel-react";
import { Dialog } from "radix-ui";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import { useCallback, useEffect, useState, type ReactNode } from "react";
import { useT } from "../i18n";
import { thumbUrl } from "../lib/image-url";

/** A product's photos: swipe or arrows, small copies under them, a click opens the photo large. */
export function Gallery({ title, photos, tag }: { title: string; photos: string[]; tag?: ReactNode }) {
  const [ref, api] = useEmblaCarousel({ loop: false });
  const [index, setIndex] = useState(0);
  const [zoom, setZoom] = useState<string | null>(null);
  const { t } = useT();
  const onSelect = useCallback(() => api && setIndex(api.selectedScrollSnap()), [api]);
  useEffect(() => {
    if (!api) return;
    api.on("select", onSelect);
    return () => void api.off("select", onSelect);
  }, [api, onSelect]);

  return (
    <div className="gallery">
      <div className="gallery-main">
        {tag}
        {photos.length === 0 ? (
          <div className="noimg" style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", background: "var(--muted)" }}>
            <span className="muted">{t("deal.noPhoto")}</span>
          </div>
        ) : (
          <div className="embla-vp" ref={ref}>
            <div className="embla-track">
              {photos.map((p, i) => (
                <div className="embla-slide" key={p}>
                  <img
                    src={thumbUrl(p, "full")}
                    alt={i === 0 ? title : t("deal.photoOf", { title, n: i + 1 })}
                    width={1200}
                    height={1200}
                    loading={i === 0 ? "eager" : "lazy"}
                    fetchPriority={i === 0 ? "high" : "auto"}
                    onClick={() => setZoom(p)}
                    onError={(e) => {
                      if (e.currentTarget.src !== p) e.currentTarget.src = p;
                    }}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
        {photos.length > 1 && (
          <>
            <button type="button" className="icon-btn gallery-nav prev" onClick={() => api?.scrollPrev()} disabled={index === 0} aria-label={t("deal.prevPhoto")}>
              <ChevronLeft aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn gallery-nav next" onClick={() => api?.scrollNext()} disabled={index === photos.length - 1} aria-label={t("deal.nextPhoto")}>
              <ChevronRight aria-hidden="true" />
            </button>
          </>
        )}
      </div>
      {photos.length > 1 && (
        <div className="thumbs" role="tablist" aria-label={t("deal.photos")}>
          {photos.map((p, i) => (
            <button key={p} type="button" role="tab" aria-selected={i === index} aria-current={i === index} aria-label={t("deal.photoN", { n: i + 1 })} onClick={() => api?.scrollTo(i)}>
              <img src={thumbUrl(p, "logo")} alt="" loading="lazy" width={72} height={72} />
            </button>
          ))}
        </div>
      )}
      <Dialog.Root open={zoom != null} onOpenChange={(o) => !o && setZoom(null)}>
        <Dialog.Portal>
          <Dialog.Overlay className="overlay" style={{ background: "rgba(20,33,61,.85)" }} />
          <Dialog.Content className="zoom" aria-describedby={undefined}>
            <Dialog.Title className="sr-only">{title}</Dialog.Title>
            {zoom && <img src={thumbUrl(zoom, "full")} alt={title} />}
            <Dialog.Close className="icon-btn" aria-label={t("close")}>
              <X aria-hidden="true" />
            </Dialog.Close>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  );
}
