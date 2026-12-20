import { Search } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { useNavigate, useSearchParams } from "react-router";
import { paths } from "../lib/links";

type Props = { size?: "header" | "hero"; autoFocus?: boolean; id: string };

/** The search field: Enter opens /axtaris?q=… (keeps the current text when already on the results page). */
export function SearchBox({ size = "header", autoFocus, id }: Props) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const current = params.get("q") ?? "";
  const [value, setValue] = useState(current);
  useEffect(() => setValue(current), [current]);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const q = value.trim();
    navigate(paths.search(q || undefined));
  };
  return (
    <form role="search" className={size === "hero" ? "hero-search" : "header-search"} onSubmit={submit}>
      <label className="sr-only" htmlFor={id}>
        Endirim axtarın
      </label>
      <div className="search-field">
        <Search aria-hidden="true" />
        <input
          id={id}
          type="search"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder={size === "hero" ? "Məhsul, mağaza və ya kateqoriya: məsələn, qulaqlıq" : "Endirim axtarın"}
          autoComplete="off"
          enterKeyHint="search"
          autoFocus={autoFocus}
        />
        {size === "hero" && (
          <button type="submit" className="btn btn-primary">
            Axtar
          </button>
        )}
      </div>
    </form>
  );
}
