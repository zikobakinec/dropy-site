import { EmptyState } from "../components/States";

/** Placeholder for pages that arrive in a later stage of this work (removed in stage 2/3). */
export function Pending({ title }: { title: string }) {
  return (
    <div className="shell">
      <EmptyState title={title} text="Bu səhifə növbəti mərhələdə əlavə olunacaq." />
    </div>
  );
}
