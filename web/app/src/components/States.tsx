import type { ReactNode } from "react";
import { quickArt } from "../lib/categories";

export function SkeletonCard() {
  return (
    <div className="skel-card" aria-hidden="true">
      <div className="skel skel-media" />
      <div className="lines">
        <div className="skel" style={{ height: 10, width: "40%" }} />
        <div className="skel" style={{ height: 13, width: "92%" }} />
        <div className="skel" style={{ height: 13, width: "70%" }} />
        <div className="skel" style={{ height: 16, width: "45%", marginTop: 6 }} />
      </div>
    </div>
  );
}

export function SkeletonGrid({ count = 8 }: { count?: number }) {
  return (
    <div className="deal-grid" role="status" aria-label="Endirimlər yüklənir">
      {Array.from({ length: count }, (_, i) => (
        <SkeletonCard key={i} />
      ))}
    </div>
  );
}

export function ErrorState({ title = "Endirimləri yükləmək alınmadı", onRetry, compact }: { title?: string; onRetry?: () => void; compact?: boolean }) {
  return (
    <div className={compact ? "state compact" : "state"} role="alert">
      <h3>{title}</h3>
      <p>İnternet bağlantısını yoxlayın və yenidən cəhd edin. Problem davam edərsə, bir neçə dəqiqə sonra qayıdın.</p>
      {onRetry && (
        <button type="button" className="btn btn-dark" onClick={onRetry}>
          Yenidən cəhd edin
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, text, action, art = "new" }: { title: string; text?: string; action?: ReactNode; art?: Parameters<typeof quickArt>[0] }) {
  return (
    <div className="state">
      <img src={quickArt(art)} alt="" width={96} height={96} />
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  );
}
