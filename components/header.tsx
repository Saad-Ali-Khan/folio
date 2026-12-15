"use client";

import Link from "next/link";
import { ShopSocials } from "./shop-socials";
import { useCart } from "./cart-provider";
import { ArrowUpRight, BagIcon } from "./storefront-icons";

export function Header() {
  const { count, ready } = useCart();

  return (
    <header className="storefront-header">
      <a href="#main-content" className="storefront-skip">Skip to content</a>
      <div className="storefront-masthead storefront-container">
        <Link
          href="/"
          aria-label="OldBookShop home" className="storefront-wordmark"
        >
          <span className="shop-brand-line"><span>OLDBOOKSHOP</span></span><span className="storefront-tagline">Buy and sell original books, old and new.</span>
        </Link>
        <nav className="storefront-nav" aria-label="Main navigation">
          <ShopSocials />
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
