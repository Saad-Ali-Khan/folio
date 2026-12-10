import type { Metadata } from "next";
import Link from "next/link";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { CartProvider } from "@/components/cart-provider";
import { Header } from "@/components/header";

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
    default: "Folio — Independent Bookstore",
    template: "%s — Folio",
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
              <div><p className="storefront-footer-brand">FOLIO.</p><p>Books worth keeping.</p></div>
              <p>Independent bookshop · Delivery across Pakistan</p>
              <Link href="/reading-tools" className="storefront-admin-link">Reading tools ↗</Link>
              <Link href="/admin" className="storefront-admin-link">Manage inventory ↗</Link>
            </div>
          </footer>
        </CartProvider>
      </body>
    </html>
  );
}
