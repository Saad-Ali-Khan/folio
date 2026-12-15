import { ShopAnalytics } from "@/components/shop-analytics";
import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/cart-provider";
import { Header } from "@/components/header";
import { ShopSocials, WhatsAppButton } from "@/components/shop-socials";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: {
    default: "OldBookShop — Independent Bookstore",
    template: "%s — OldBookShop",
  },
  description:
    "A small, carefully chosen shelf of books worth keeping. Classics, modern fiction, and a little nonfiction.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="flex min-h-full flex-col bg-cream text-ink">
        <CartProvider>
          <Header />
          <main id="main-content" className="flex-1">{children}</main>
          <footer className="storefront-footer">
            <div className="storefront-container storefront-footer-inner">

              <p>Delivery across Pakistan · Rs 250 delivery · Free from Rs 5,000</p>
              <nav className="obs-policy-links" aria-label="Customer care">
                <Link href="/policies#delivery">Shipping</Link>
                <Link href="/policies#returns">Returns &amp; refunds</Link>
                <Link href="/policies#privacy">Privacy</Link>
                <Link href="/policies#terms">Terms of sale</Link>
              </nav>
              <ShopAnalytics />
              <ShopSocials />
              <a href="/admin" className="storefront-admin-link">Manage inventory ↗</a>
            </div>
          </footer>
          <WhatsAppButton />
        </CartProvider>
      </body>
    </html>
  );
}
