"use client";

import Link from "next/link";
import { useCart } from "./cart-provider";
import { ArrowUpRight, BagIcon } from "./storefront-icons";
import { FREE_SHIPPING_AT } from "@/lib/store-policy";
import { formatPrice } from "@/lib/format";

export function Header() {
  const { count, ready } = useCart();

  return (
    <header className="storefront-header">
      <a href="#main-content" className="storefront-skip">Skip to content</a>
      <div className="storefront-announcement">Independent bookshop · Pakistan <span aria-hidden="true">/</span> Free shipping from {formatPrice(FREE_SHIPPING_AT)}</div>
      <div className="storefront-masthead storefront-container">
        <Link
          href="/"
          aria-label="Folio home" className="storefront-wordmark"
        >
          FOLIO<span className="storefront-tagline">Books, without the noise.</span>
        </Link>
        <nav className="storefront-nav" aria-label="Main navigation">
          <Link
            href="/#catalog"
            className="storefront-shop-link"
          >
            Shop the shelf <ArrowUpRight />
          </Link>
          <Link
            href="/cart"
            className="storefront-cart" aria-label={`Cart${ready && count > 0 ? `, ${count} ${count === 1 ? "book" : "books"}` : ""}`}
          >
            <BagIcon /><span>Cart</span><span className="storefront-cart-count">{ready ? count : 0}</span>
          </Link>
        </nav>
      </div>
    </header>
  );
}
