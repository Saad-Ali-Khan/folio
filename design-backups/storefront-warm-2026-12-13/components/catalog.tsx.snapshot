import Link from "next/link";
import { CuratedLists } from "./curated-lists";
import { connection } from "next/server";
import { and, eq, gt, lt, count, ilike, or, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { readWithRetry } from "@/lib/db/read";
import { books, type Book } from "@/lib/db/schema";
import { BookCard } from "./book-card";

type SearchParams = Promise<{
  q?: string | string[];
  page?: string | string[];
  shelf?: string | string[];
  collection?: string | string[];
}>;

const PER_PAGE = 12;

export async function Catalog({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const requestedPage =
    typeof params.page === "string" ? Number.parseInt(params.page, 10) : 1;
  const page =
    Number.isSafeInteger(requestedPage) && requestedPage > 0 && requestedPage <= 10000 ? requestedPage : 1;
  const shelf = params.shelf === "available" || params.shelf === "under-2000" ? params.shelf : "all";
  const shelfHref = (target: string) => {
    const next = new URLSearchParams();
    if (query) next.set("q", query);
    if (target !== "all") next.set("shelf", target);
    return `/${next.size ? `?${next}` : ""}#catalog`;
  };

  // Readings must never be baked into the static shell, and the embedded
  // PGlite driver reads the clock while querying.
  await connection();
  if (params.shelf === "curated") return <CuratedLists collection={params.collection} />;

  let rows: Book[] = [];
  let total = 0;
  let failed = false;

  try {
    const db = await getDb();
    const searchFilter = query
      ? or(ilike(books.title, `%${query}%`), ilike(books.author, `%${query}%`))
      : undefined;

    const filter = and(eq(books.status, "published"), gt(books.priceCents, 0), searchFilter,
      shelf === "available" ? gt(books.stock, 0) : shelf === "under-2000" ? lt(books.priceCents, 200000) : undefined);
    const readPage = () => db
      .select({ book: books, total: sql<number>`count(*) over()`.mapWith(Number) })
      .from(books)
      .where(filter)
      .orderBy(books.title, books.id)
      .limit(PER_PAGE)
      .offset((page - 1) * PER_PAGE);
    // Retrying this read cannot create an order or change stock.
    const bookRows = await readWithRetry(readPage);
    rows = bookRows.map(row => row.book);
    total = bookRows[0]?.total ??
      (await readWithRetry(() => db.select({ value: count() }).from(books).where(filter)))[0]?.value ?? 0;
  } catch (error) {
    console.error("Catalog query failed", error);
    const cause = error instanceof Error ? error.cause : undefined;
    if (cause && typeof cause === "object" && "code" in cause && typeof cause.code === "string") {
      console.error("Catalog database error code", cause.code);
    }
    failed = true;
  }

  if (failed) {
    return (
      <section className="editorial-empty" role="status">
        <h3 className="font-display text-xl">The shelf is taking a moment</h3>
        <p className="mt-2 max-w-prose text-sm leading-relaxed text-ink/70">
          We couldn’t load the books right now. Please try again shortly.
        </p>
        <Link href={shelfHref(shelf)} className="storefront-text-link">Try loading the shelf again ↗</Link>
      </section>
    );
  }

  const pageCount = Math.max(1, Math.ceil(total / PER_PAGE));
  const start = total === 0 ? 0 : (page - 1) * PER_PAGE + 1;
  const end = Math.min(page * PER_PAGE, total);

  const pageHref = (target: number) => {
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (shelf !== "all") params.set("shelf", shelf);
    if (target > 1) params.set("page", String(target));
    const queryString = params.toString();
    return queryString ? `/?${queryString}#catalog` : "/#catalog";
  };

  return (
    <div>
      <div className="editorial-browse-bar">
        <nav className="editorial-filters" aria-label="Browse the shelf">
          {[["all", "All books"], ["available", "Available now"], ["under-2000", "Under Rs 2,000"], ["curated", "Curated lists"]].map(([value, label]) =>
            <Link key={value} href={shelfHref(value)} className="editorial-filter" aria-current={shelf === value ? "page" : undefined}>{label}</Link>)}
        </nav>
        <p className="editorial-result-count" role="status">
          {query && <span>“{query}” · </span>}{total === 0 ? "No books found" : rows.length ? `${start}–${end} of ${total} books` : "No books on this page"}
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="editorial-empty">
          <p className="font-display text-xl">
            Nothing on the shelf matches that.
          </p>
          <p className="mt-2 text-sm text-ink/60">
            Try a different title or author, or browse everything.
          </p>
          <Link
            href="/#catalog"
            className="mt-4 inline-block text-sm font-medium text-accent underline-offset-4 hover:underline"
          >
            Clear search
          </Link>
        </div>
      ) : (
        <div className="editorial-book-grid">
          {rows.map((book, index) => (
            <BookCard key={book.id} book={book} eager={index < 4} />
          ))}
        </div>
      )}

      {pageCount > 1 && (
        <nav
          className="mt-12 flex items-center justify-center gap-4 text-sm"
          aria-label="Pagination"
        >
          {page > 1 ? (
            <Link
              href={pageHref(page - 1)}
              className="rounded-full border border-ink/15 px-4 py-1.5 transition-colors hover:border-accent hover:text-accent"
            >
              Previous
            </Link>
          ) : (
            <span className="rounded-full border border-transparent px-4 py-1.5 text-ink/30">
              Previous
            </span>
          )}
          <span className="text-ink/60">
            Page {page} of {pageCount}
          </span>
          {page < pageCount ? (
            <Link
              href={pageHref(page + 1)}
              className="rounded-full border border-ink/15 px-4 py-1.5 transition-colors hover:border-accent hover:text-accent"
            >
              Next
            </Link>
          ) : (
            <span className="rounded-full border border-transparent px-4 py-1.5 text-ink/30">
              Next
            </span>
          )}
        </nav>
      )}
    </div>
  );
}
