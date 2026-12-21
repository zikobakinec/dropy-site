import { Link } from "react-router";
import { useT } from "../i18n";

export function Crumbs({ items }: { items: { to?: string; label: string }[] }) {
  const { t } = useT();
  return (
    <nav aria-label={t("crumbs.aria")}>
      <ol className="crumbs">
        {items.map((it, i) => (
          <li key={i}>{it.to ? <Link to={it.to}>{it.label}</Link> : <span aria-current="page">{it.label}</span>}</li>
        ))}
      </ol>
    </nav>
  );
}
