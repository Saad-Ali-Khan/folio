import {site,safeJson} from '@/lib/shop-seo';
import { Suspense } from "react";
import { Catalog } from "@/components/catalog";
import { SearchForm } from "@/components/search-form";

type SearchParams = Promise<{ q?: string | string[]; page?: string | string[]; shelf?: string | string[] }>;

const shopTitle='Original New & Used Books in Pakistan';
const shopDescription='Shop original new and used books at OldBookShop. Cash on delivery across Pakistan. Delivery costs Rs. 250 and is free on book orders of Rs. 5,000 or more.';
export async function generateMetadata({searchParams}:{searchParams:SearchParams}){
 const p=await searchParams;
 if(p.q || p.shelf) return {robots:{index:false,follow:true}};
 const page=Number(p.page);
 const suffix=Number.isSafeInteger(page)&&page>1&&page<=10000?'?page='+page:'';
 const url=site+'/'+suffix,title=shopTitle+(suffix?' · Page '+page:'');
 return {title,description:shopDescription,alternates:{canonical:url},openGraph:{title,description:shopDescription,url,siteName:'OldBookShop'}};
}
export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  return <div className="editorial-home storefront-container">
    <script type="application/ld+json" dangerouslySetInnerHTML={{__html:safeJson({'@context':'https://schema.org','@type':'OnlineStore',name:'OldBookShop',url:site,areaServed:'Pakistan',sameAs:['https://www.instagram.com/oldbookshop.pk/']})}} />
    <section id="catalog" className="editorial-catalog" aria-label="Browse books">
      <h1 className="sr-only">Browse books at OldBookShop</h1>
      <div className="editorial-shelf-heading shop-catalog-toolbar"><SearchForm defaultValue={query} shelf={params.shelf} /></div>
      <Suspense fallback={<CatalogSkeleton />}><Catalog searchParams={searchParams} /></Suspense>
    </section>
  </div>;
}

function CatalogSkeleton() {
  return <div role="status" aria-label="Loading books"><span className="sr-only">Loading the shelf…</span><div className="editorial-book-grid" aria-hidden="true">
    {Array.from({ length: 8 }).map((_, index) => <div key={index}><div className="aspect-[3/4] animate-pulse bg-parchment" /><div className="mt-4 h-5 w-3/4 animate-pulse bg-ink/10" /><div className="mt-2 h-3 w-1/2 animate-pulse bg-ink/10" /></div>)}
  </div></div>;
}
