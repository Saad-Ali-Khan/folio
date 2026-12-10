import Link from "next/link";
import { Suspense } from "react";
import { Catalog } from "@/components/catalog";
import { SearchForm } from "@/components/search-form";
import { ArrowUpRight } from "@/components/storefront-icons";
import { FREE_SHIPPING_AT, SHIPPING_FEE } from "@/lib/store-policy";
import { formatPrice } from "@/lib/format";

type SearchParams = Promise<{ q?: string | string[]; page?: string | string[]; shelf?: string | string[] }>;

export default async function HomePage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const query = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const browsing = !!query || params.shelf === "available" || params.shelf === "under-2000" || Number(params.page) > 1;
  return <div className="editorial-home storefront-container">
    {!browsing ? <section className="editorial-hero" aria-labelledby="storefront-heading">
      <div><p className="storefront-eyebrow">Your next good obsession.</p>
        <h1 id="storefront-heading">Read<br />something<br /><span>remarkable.</span></h1>
      </div>
      <div className="editorial-hero-side"><span className="editorial-initial" aria-hidden="true">F.</span>
        <p>For the curious, the restless, and everyone who’s ever missed their stop for a book.</p>
        <Link href="#catalog" className="storefront-primary">Explore books <ArrowUpRight /></Link>
      </div>
    </section> : <section className="editorial-browse-heading"><p className="storefront-eyebrow">Books worth keeping.</p><h1>The Folio shelf.</h1></section>}
    <section id="catalog" className="editorial-catalog" aria-labelledby="catalog-heading">
      <div className="editorial-shelf-heading"><div><p className="storefront-eyebrow">The Folio selection</p><h2 id="catalog-heading">Good books. Full stop.</h2></div><SearchForm defaultValue={query} shelf={params.shelf} /></div>
      <Suspense fallback={<CatalogSkeleton />}><Catalog searchParams={searchParams} /></Suspense>
    </section>
    <section className="editorial-closing" aria-label="Shopping at Folio">
      <h2>A small selection.<br />A world of possibilities.</h2>
      <div><p>Delivery across Pakistan for {formatPrice(SHIPPING_FEE)}.</p><p>Free shipping from {formatPrice(FREE_SHIPPING_AT)}.</p><span>Cash on delivery · Confirm your order on WhatsApp</span></div>
    </section>
  </div>;
}

function CatalogSkeleton() {
  return <div role="status" aria-label="Loading books"><span className="sr-only">Loading the shelf…</span><div className="editorial-book-grid" aria-hidden="true">
    {Array.from({ length: 8 }).map((_, index) => <div key={index}><div className="aspect-[3/4] animate-pulse bg-parchment" /><div className="mt-4 h-5 w-3/4 animate-pulse bg-ink/10" /><div className="mt-2 h-3 w-1/2 animate-pulse bg-ink/10" /></div>)}
  </div></div>;
}
