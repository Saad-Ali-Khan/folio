import {bookUrl,describe,imageFor,product,safeJson} from '@/lib/shop-seo';
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { and, eq, gt } from "drizzle-orm";
import { AddToCartButton } from "@/components/add-to-cart";
import { BookCover } from "@/components/book-cover";
import { getDb } from "@/lib/db";
import { readWithRetry } from "@/lib/db/read";
import { bookEditions, bookPhotos, books } from "@/lib/db/schema";
import { formatPrice } from "@/lib/format";
import { publicEdition } from "@/lib/public-edition";
import { FREE_SHIPPING_AT, SHIPPING_FEE } from "@/lib/store-policy";

// Book pages resolve their slug before rendering so unknown titles get a real
// 404 status instead of a streamed soft 404.
export const dynamic = "force-dynamic";

type Params = { slug: string };

const getBook = cache(async (slug: string) => {
  const db = await getDb();
  const [book] = await readWithRetry(() => db
    .select()
    .from(books)
    .where(and(eq(books.slug, slug), eq(books.status, "published"), gt(books.priceCents, 0)))
    .limit(1));
  return book ?? null;
});

const hasPhoto = cache(async (id:number)=>{
 const db=await getDb();
 const [photo]=await readWithRetry(()=>db.select({bookId:bookPhotos.bookId}).from(bookPhotos).where(eq(bookPhotos.bookId,id)).limit(1));
 return Boolean(photo);
});
export async function generateMetadata({
  params,
}: {
  params: Promise<Params>;
}): Promise<Metadata> {
  const { slug } = await params;
  await connection();
  const book = await getBook(slug);
  if (!book) return {title:"Book not found",robots:{index:false}};
 const url=bookUrl(book.slug),title=book.title+' by '+book.author,description=describe(book);
 const image=imageFor(book,await hasPhoto(book.id));
 return {title,description,alternates:{canonical:url},openGraph:{title,description,url,siteName:'OldBookShop',type:'website',...(image?{images:[{url:image,alt:book.title}]}:{})}};
}

export default async function BookPage({
  params,
}: {
  params: Promise<Params>;
}) {
  const { slug } = await params;
  await connection();
  const book = await getBook(slug);
  if (!book) notFound();
  const db = await getDb();
  const photo = await hasPhoto(book.id);
  const [edition] = await readWithRetry(() => db.select({ publisher: bookEditions.publisher, translator: bookEditions.translator,
    language: bookEditions.language, edition: bookEditions.edition, reviewStatus: bookEditions.reviewStatus, candidates: bookEditions.candidates })
    .from(bookEditions).where(eq(bookEditions.bookId, book.id)).limit(1));
  const displayEdition = publicEdition(book.isbn, edition);

  return (
    <div className="storefront-container py-8 sm:py-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJson(product(book,photo))}} />
      <Link
        href="/"
        className="text-sm text-ink/60 underline-offset-4 transition-colors hover:text-accent hover:underline"
      >
        ← Back to catalog
      </Link>

      <div className="mt-8 grid gap-10 md:grid-cols-[minmax(240px,360px)_1fr] lg:gap-16">
        <div className="space-y-5">
          <div className="flex justify-center bg-parchment px-8 py-10">
          <BookCover
            src={book.coverUrl}
            title={book.title}
            eager
            className="aspect-[2/3] w-full max-w-[260px] shadow-md ring-1 ring-ink/5"
            sizes="(max-width: 768px) 60vw, 300px"
          />
          </div>
          {photo && (
            <figure>
              {/* This endpoint serves an already resized WebP photograph. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`/api/books/${encodeURIComponent(book.slug)}/photo`}
                alt={`Uploaded full cover of ${book.title}`}
                width={1200} height={1600}
                className="h-auto w-full max-w-[300px] rounded-sm"
                loading="lazy" />
              <figcaption className="mt-2 text-sm text-ink/60">Uploaded cover</figcaption>
            </figure>
          )}
        </div>

        <div>
          <p className="text-xs uppercase tracking-[0.18em] text-accent">
            {book.author}
          </p>
          <h1 className="mt-3 text-4xl font-bold leading-tight tracking-[-0.04em] sm:text-5xl">
            {book.title}
          </h1>
          <p className="mt-4 text-2xl font-medium">
            {formatPrice(book.priceCents)}
          </p>
          <StockBadge stock={book.stock} />

          <p className="mt-6 max-w-prose leading-relaxed text-ink/75">
            {book.description}
          </p>

          <div className="mt-8">
            <AddToCartButton
              book={{
                id: book.id,
                slug: book.slug,
                title: book.title,
                author: book.author,
                priceCents: book.priceCents,
                coverUrl: book.coverUrl,
              }}
              disabled={book.stock <= 0}
              className="px-7 py-3"
            />
          </div>

          <dl className="mt-10 grid gap-4 border-t border-ink/10 pt-6 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-ink/50">ISBN</dt>
              <dd className="mt-0.5 font-mono text-xs">{book.isbn.startsWith("manual-") ? "Not verified" : book.isbn}</dd>
            </div>
            <div>
              <dt className="text-ink/50">Availability</dt>
              <dd className="mt-0.5">
                {book.stock > 0
                  ? "Ships in 1–2 business days"
                  : "Currently unavailable"}
              </dd>
            </div>
            {([['publisher', 'Publisher'], ['translator', 'Translator'], ['language', 'Language'], ['edition', 'Edition / printing']] as const).map(([key, label]) =>
              displayEdition[key] ? <div key={key}><dt className="text-ink/50">{label}</dt><dd className="mt-0.5">{displayEdition[key]}</dd></div> : null)}
            <div>
              <dt className="text-ink/50">Shipping</dt>
              <dd className="mt-0.5">{formatPrice(SHIPPING_FEE)} nationwide · Free from {formatPrice(FREE_SHIPPING_AT)}</dd>
            </div>
          </dl>
          {displayEdition.source && <p className="mt-3 text-xs text-ink/50">Edition details from <a href={displayEdition.source} target="_blank" rel="noopener noreferrer" className="underline">{displayEdition.catalog}</a>, matched by ISBN.</p>}
        </div>
      </div>
    </div>
  );
}

function StockBadge({ stock }: { stock: number }) {
  if (stock <= 0) {
    return (
      <p className="mt-3 inline-flex rounded-full bg-red-100 px-3 py-1 text-xs font-medium text-red-800">
        Sold out
      </p>
    );
  }
  if (stock <= 5) {
    return (
      <p className="mt-3 inline-flex rounded-full bg-amber-100 px-3 py-1 text-xs font-medium text-amber-900">
        Only {stock} left
      </p>
    );
  }
  return (
    <p className="mt-3 inline-flex rounded-full bg-emerald-100 px-3 py-1 text-xs font-medium text-emerald-900">
      In stock
    </p>
  );
}
