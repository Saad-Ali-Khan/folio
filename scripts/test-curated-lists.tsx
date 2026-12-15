import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { renderToStaticMarkup } from 'react-dom/server';
import * as schema from '../lib/db/schema';
import type { Database } from '../lib/db';
import { CuratedLists } from '../components/curated-lists';
import { CartProvider } from '../components/cart-provider';

async function main() {
  delete process.env.DATABASE_URL;
  const engine = new PGlite();
  try {
    for (const file of readdirSync('drizzle').filter(file => file.endsWith('.sql')).sort()) await engine.exec(readFileSync('drizzle/' + file, 'utf8'));
    const db = drizzle(engine, { schema });
    const globals = globalThis as typeof globalThis & { folioDb?: Promise<Database>; folioDbUrl?: string };
    globals.folioDb = Promise.resolve(db as unknown as Database); globals.folioDbUrl = undefined;
    await db.insert(schema.books).values([
      { isbn: 'manual-curated-1', slug: 'edition-one', title: 'East of Eden', author: 'John Steinbeck', priceCents: 300000, stock: 1, status: 'published' },
      { isbn: 'manual-curated-2', slug: 'edition-two', title: 'EAST OF EDEN', author: 'John Steinbeck', priceCents: 120000, stock: 2, status: 'published' },
      { isbn: 'manual-curated-3', slug: 'different-live-slug', title: 'Love in the time of cholera', author: 'Gabriel García Márquez', priceCents: 80000, stock: 1, status: 'published' },
      { isbn: 'manual-curated-4', slug: 'private-draft', title: 'East of Eden', author: 'John Steinbeck', priceCents: 50000, stock: 1, status: 'draft' },
    ]);
    const markup = renderToStaticMarkup(<CartProvider>{await CuratedLists({ collection: 'modern-classics' })}</CartProvider>);
    for (const slug of ['edition-one', 'edition-two', 'different-live-slug']) assert(markup.includes('/books/' + slug));
    for (const slug of ['private-draft']) assert(!markup.includes(slug));
    const empty = renderToStaticMarkup(<CartProvider>{await CuratedLists({ collection: 'a-short-escape' })}</CartProvider>);
    assert(empty.includes('No books in this list are on the shelf right now.'));
    const invalid = renderToStaticMarkup(<CartProvider>{await CuratedLists({ collection: '../../private' })}</CartProvider>);
    for (const name of ['Modern classics', 'A short escape', 'Into the dark']) assert(invalid.includes(name));
    assert(invalid.replace(/<!--.*?-->/g, '').includes('3 books'));
    const [{ total }] = await engine.query<{ total: number }>('select count(*)::int as total from books').then(result => result.rows);
    assert.equal(total, 4);
    console.log('PASS curated lists use live titles independently of slugs, preserve separate editions, hide drafts, handle empty/invalid lists and leave inventory unchanged. Isolated fixtures; no network.');
  } finally { await engine.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
