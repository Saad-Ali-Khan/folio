import { SearchIcon } from "./storefront-icons";

export function SearchForm({ defaultValue = "", shelf }: { defaultValue?: string; shelf?: string | string[] }) {
  return <form action="/#catalog" method="get" role="search" className="storefront-search">
    <label htmlFor="catalog-search" className="sr-only">Search books by title or author</label>
    <SearchIcon />
    {(shelf === "available" || shelf === "under-2000") && <input type="hidden" name="shelf" value={shelf} />}
    <input id="catalog-search" type="search" name="q" maxLength={100} defaultValue={defaultValue} placeholder="Find a title or author" />
    <button type="submit">Search</button>
  </form>;
}
