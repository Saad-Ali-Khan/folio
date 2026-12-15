import Link from 'next/link';
import Image from 'next/image';
import { and, eq, gt, inArray, sql } from 'drizzle-orm';
import { getDb } from '@/lib/db';
import { readWithRetry } from '@/lib/db/read';
import { books } from '@/lib/db/schema';
import { BookCard } from './book-card';
const lists = [
 { id: 'modern-classics', title: 'Modern classics', description: 'Big lives, lasting stories.', titles: ['east of eden', 'love in the time of cholera'] },
 { id: 'a-short-escape', title: 'A short escape', description: 'A little time, another world.', titles: ['the little prince'] },
 { id: 'into-the-dark', title: 'Into the dark', description: 'Fiction that stays with you.', titles: ['blood meridian'] },
];
export async function CuratedLists({ collection }: { collection?: string | string[] }) {
 const selected = lists.find(list => list.id === collection);
 const db = await getDb();
 const rows = await readWithRetry(() => db.select().from(books).where(and(eq(books.status, 'published'),gt(books.priceCents,0),inArray(sql`lower(trim(${books.title}))`, lists.flatMap(list => list.titles)))).orderBy(books.title, books.id));
 return <div>
  <nav className="editorial-filters curated-tabs" aria-label="Browse the shelf">
   <Link className="editorial-filter" href="/#catalog">All books</Link>
   <Link className="editorial-filter" href="/?shelf=available#catalog">Available now</Link>
   <Link className="editorial-filter" href="/?shelf=under-2000#catalog">Under Rs 2,000</Link>
   <Link className="editorial-filter" href="/?shelf=curated#catalog" aria-current="page">Curated lists</Link>
  </nav>
  {selected ? <>
   <Link className="curated-back" href="/?shelf=curated#catalog">← All curated lists</Link>
   <div className="curated-heading"><h2>{selected.title}</h2><p>{selected.description}</p></div>
   <div className="editorial-book-grid">{rows.filter(book => selected.titles.includes(book.title.trim().toLowerCase())).map(book => <BookCard key={book.id} book={book} eager />)}</div>
   {!rows.some(book => selected.titles.includes(book.title.trim().toLowerCase())) && <p className="editorial-empty">No books in this list are on the shelf right now.</p>}
  </> : <div className="curated-grid">{lists.map((list,index) => {
   const selectedBooks = rows.filter(book => list.titles.includes(book.title.trim().toLowerCase()));
   return <Link className="curated-card" key={list.id} href={'/?shelf=curated&collection='+list.id+'#catalog'}>
    <div className="curated-art"><span className="curated-number">0{index+1}</span><div className="curated-covers">{selectedBooks.slice(0,2).map(book => book.coverUrl ? <Image key={book.id} src={book.coverUrl} width={100} height={150} alt="" unoptimized /> : null)}</div></div>
    <div className="curated-copy"><span>{selectedBooks.length} {selectedBooks.length === 1 ? 'book' : 'books'}</span><h2>{list.title}</h2><p>{list.description}</p><strong>Explore list ↗</strong></div>
   </Link>;
  })}</div>}
 </div>;
}
