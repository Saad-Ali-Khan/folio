import type {MetadataRoute} from 'next';
import {and,eq,gt} from 'drizzle-orm';
import {getDb} from '../lib/db';
import {readWithRetry} from '../lib/db/read';
import {books} from '../lib/db/schema';
import {site,bookUrl} from '../lib/shop-seo';
export const dynamic='force-dynamic';
export default async function sitemap():Promise<MetadataRoute.Sitemap>{
 const db=await getDb();
 const rows=await readWithRetry(()=>db.select({slug:books.slug}).from(books).where(and(eq(books.status,'published'),gt(books.priceCents,0))).orderBy(books.id));
 return [{url:site+'/'},{url:site+'/policies'},...rows.map(b=>({url:bookUrl(b.slug)}))];
}
