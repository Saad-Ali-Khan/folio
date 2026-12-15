import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import { CartView } from "@/components/cart-view";
import { codWhatsAppNumber } from "@/lib/cod-order";

export const metadata: Metadata = {
  title: "Cart", robots: {index:false, follow:false},
};

async function CheckoutCart() {
  await connection();
  return <CartView checkoutEnabled={Boolean(codWhatsAppNumber())} />;
}

export default function CartPage() {
  return (
    <div className="storefront-container py-10 sm:py-14">
      <p className="storefront-eyebrow">A little more shelf space</p>
      <h1 className="mt-3 text-4xl font-bold tracking-tight sm:text-5xl">Your cart.</h1>
      <div className="mt-8">
        <Suspense fallback={<p role="status">Loading your cart…</p>}>
          <CheckoutCart />
        </Suspense>
      </div>
    </div>
  );
}
