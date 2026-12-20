import { Link, useParams } from "react-router";
import { Browse } from "../components/Browse";
import { Crumbs } from "../components/Crumbs";
import { EmptyState } from "../components/States";
import { useCategories, useFeed } from "../data/queries";
import { categoryArt } from "../lib/categories";
import { paths } from "../lib/links";
import { usePageTitle } from "../lib/use-page-title";
import { NotFound } from "./NotFound";

export function CategoryPage() {
  const { slug = "" } = useParams();
  const feed = useFeed();
  const { data: categories, isPending } = useCategories();
  const category = categories?.find((c) => c.slug === slug);
  usePageTitle(category ? `${category.name} endirimləri` : null);
  if (!isPending && categories && !category) return <NotFound />;
  const count = feed.data?.filter((c) => c.category === slug).length;
  const art = category ? categoryArt(category.icon) : undefined;
  return (
    <div className="shell">
      <header className="page-head">
        <Crumbs items={[{ to: paths.home, label: "Ana səhifə" }, { label: category?.name ?? "Kateqoriya" }]} />
        <div className="page-title">
          {art && <img src={art} alt="" width={72} height={72} />}
          <div>
            <h1>{category?.name ?? " "}</h1>
            {count != null && <p className="page-sub num">{count.toLocaleString("az")} aktiv endirim</p>}
          </div>
        </div>
      </header>
      <Browse
        items={feed.data}
        isError={feed.isError}
        onRetry={() => feed.refetch()}
        fixed={{ category: slug }}
        empty={
          <EmptyState
            title="Bu kateqoriyada hazırda endirim yoxdur"
            text="Yeni endirimlər hər gün əlavə olunur."
            action={
              <Link className="btn btn-dark" to={paths.home}>
                Bütün kateqoriyalar
              </Link>
            }
          />
        }
      />
    </div>
  );
}
