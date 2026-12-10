import Link from "next/link";
import type { Book } from "@/lib/db/schema";
import { formatPrice } from "@/lib/format";
import { AddToCartButton } from "./add-to-cart";
import { BookCover } from "./book-cover";

export function BookCard({ book, eager }: { book: Book; eager?: boolean }) {
  return <article className="editorial-book-card">
    <Link href={`/books/${book.slug}`} className="editorial-cover-link" aria-label={`View ${book.title} by ${book.author}`}>
      <BookCover src={book.coverUrl} title={book.title} eager={eager} className="editorial-cover" sizes="(max-width: 639px) 35vw, (max-width: 1023px) 24vw, 190px" />
    </Link>
    <div className="editorial-book-info"><h3><Link href={`/books/${book.slug}`}>{book.title}</Link></h3><p className="editorial-book-author">{book.author}</p>
      <div className="editorial-book-bottom"><p className="editorial-book-price">{formatPrice(book.priceCents)}</p>
        <AddToCartButton book={{ id: book.id, slug: book.slug, title: book.title, author: book.author, priceCents: book.priceCents, coverUrl: book.coverUrl }} disabled={book.stock <= 0} label="Add to cart +" className="editorial-quick-add" />
      </div>
    </div>
  </article>;
}
