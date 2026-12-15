"use client";
import { measure } from "./shop-analytics";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatPrice } from "@/lib/format";
import { useCart } from "@/components/cart-provider";

const fieldClass = "mt-1 w-full rounded border border-ink/20 bg-white px-3 py-2 text-sm";

export function CodCheckout({ items, copyIds, total, onChanged }: {
  items: { id: number; qty: number }[];
  copyIds: string[];
  total: number;
  onChanged: () => void;
}) {
  const { approvedReference, trackCodRequest } = useCart();
  const started=useRef(false);
  const [pending, setPending] = useState<{ reference: string; whatsappUrl?: string; whatsappMode?: string; messageState?: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [testAvailable, setTestAvailable] = useState(false);
  const [testSelected, setTestSelected] = useState(false);
  const [testSent, setTestSent] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/admin/whatsapp/test", { signal: controller.signal }).then(async response => {
      if (response.ok) setTestAvailable((await response.json()).configured === true);
    }).catch(() => {});
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const fields = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setTestSent(false);
    try {
      // Reuse the key after a lost response, including after a page reload. Only
      // a hash of delivery/cart details is stored as the session-storage key.
      const input = { ...fields, items, totalCents: total, whatsappConsent: fields.whatsappConsent === "on" };
      const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(JSON.stringify(input)));
      const storageKey = `folio.cod.${Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("")}`;
      const checkoutKey = sessionStorage.getItem(storageKey) || crypto.randomUUID();
      sessionStorage.setItem(storageKey, checkoutKey);
      const endpoint = testSelected ? "/api/admin/whatsapp/checkout" : "/api/checkout";
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...input, checkoutKey,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 410) sessionStorage.removeItem(storageKey);
        if (response.status === 409) onChanged();
        throw new Error(result.error ?? "Checkout is unavailable. Try again.");
      }
      if (result.whatsappTest === true && result.accepted === true) {
        setTestSent(true);
        return;
      }
      if (typeof result.reference === "string" && (typeof result.whatsappUrl === "string" || result.whatsappMode === "shop")) {
        if (typeof result.statusToken === "string") {
          await trackCodRequest({ reference: result.reference, token: result.statusToken, copyIds });
        }
        if (!testSelected) measure("cod_requested");
        setPending(result);
      } else {
        throw new Error("Checkout is unavailable. Try again.");
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Checkout is unavailable. Try again.");
    } finally {
      setBusy(false);
    }
  }

  if (pending && pending.reference !== approvedReference) {
    return (
      <section className="mt-5 space-y-3 border-t border-ink/10 pt-4">
        {pending.whatsappMode === "shop" ? <>
          <h3 className="font-display text-lg">Check your WhatsApp</h3>
          <p className="text-sm">Your request reference is <strong>{pending.reference}</strong>.</p>
          <p role="status" className="text-sm">{["accepted", "sent", "delivered", "read"].includes(pending.messageState ?? "")
            ? "OldBookShop has submitted your confirmation message to WhatsApp. Tap Confirm order in that message. Your books are reserved only after confirmation succeeds."
            : pending.messageState === "failed"
              ? "WhatsApp did not accept the confirmation message. Your request is saved for the shop to review; no books have been reserved."
              : "Your request is saved, but we could not confirm whether the WhatsApp message was sent. Check your inbox before trying again. The shop can help using your reference."}</p>
          <p className="text-sm">Once confirmed, the ordered copies will come out of your cart. If you already have an unshipped order, the shop will confirm its combined total.</p>
        </> : <>
        <h3 className="font-display text-lg">Send your request on WhatsApp</h3>
        <p className="text-sm">Send reference <strong>{pending.reference}</strong> from the number you entered. Once OldBookShop approves the request, the ordered copies will come out of your cart.</p>
        <a href={pending.whatsappUrl} target="_blank" rel="noreferrer"
          className="block rounded-full bg-ink px-4 py-3 text-center text-sm font-medium text-cream hover:bg-accent">
          Confirm on WhatsApp
        </a>
        </>}
        <button type="button" className="text-sm underline" onClick={() => setPending(undefined)}>Change delivery details</button>
      </section>
    );
  }

  return (
    <form onFocus={()=>{
      if(started.current || testSelected) return;
      started.current=true;
      measure("begin_checkout",{items:items.map(i=>({item_id:String(i.id),quantity:i.qty}))});
    }} className="mt-5 border-t border-ink/10 pt-4" onSubmit={submit}>
      <h3 className="font-display text-lg">Cash on delivery</h3>
      <p className="mt-2 text-sm text-ink/70">Adding to an unshipped order? Use the same WhatsApp number, name, and address. OldBookShop will confirm your combined total on WhatsApp.</p>
      <fieldset disabled={busy} className="mt-3 space-y-3">
        <label className="block text-sm">Full name
          <input className={fieldClass} name="name" autoComplete="shipping name" required minLength={2} maxLength={120} />
        </label>
        <label className="block text-sm">Street address
          <input className={fieldClass} name="line1" autoComplete="shipping address-line1" required minLength={8} maxLength={200} />
        </label>
        <label className="block text-sm">Apartment, area or landmark (optional)
          <input className={fieldClass} name="line2" autoComplete="shipping address-line2" maxLength={200} />
        </label>
        <label className="block text-sm">Delivery city or town in Pakistan
          <input className={fieldClass} name="city" autoComplete="shipping address-level2" required minLength={2} maxLength={80} />
        </label>
        <label className="block text-sm">WhatsApp mobile number
          <input className={fieldClass} name="phone" type="tel" autoComplete="tel" placeholder="03XX XXXXXXX"
            maxLength={30} required />
        </label>
        <aside className="obs-return-note" aria-label="Delivery and returns">
          <strong>Delivery &amp; returns</strong>
          <p>Allow 3–7 business days after confirmation, subject to courier coverage. Please report wrong, damaged, incomplete or materially misdescribed books within 7 days of delivery. We cover approved return shipping. No change-of-mind returns. Your legal rights are unaffected.</p>
          <p>For approved returns, we initiate refunds by bank transfer or mobile wallet within 5 business days of receiving the book.</p>
          <a href="/policies#returns" target="_blank" rel="noopener noreferrer">Returns &amp; refunds ↗</a> · <a href="/policies#delivery" target="_blank" rel="noopener noreferrer">Shipping ↗</a> · <a href="/policies#privacy" target="_blank" rel="noopener noreferrer">Privacy ↗</a> · <a href="/policies#terms" target="_blank" rel="noopener noreferrer">Terms ↗</a>
        </aside>
        <label className="flex items-start gap-2 text-sm">
          <input className="mt-1" type="checkbox" name="whatsappConsent" required={!testSelected} />
          I agree to receive WhatsApp messages from OldBookShop to confirm and manage this order request.
        </label>
        {testAvailable && (
          <label className="flex items-start gap-2 text-sm">
            <input className="mt-1" type="checkbox" checked={testSelected} onChange={event => {
              setTestSelected(event.target.checked);
              setTestSent(false);
            }} />
            Send a private WhatsApp test from checkout. This leaves the cart and stock unchanged and creates no order.
          </label>
        )}
        {testSent && <p role="status" className="text-sm text-accent">Meta accepted the sample message. Check your WhatsApp inbox.</p>}
        {error && <p role="alert" className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        <button className="w-full rounded-full bg-ink px-4 py-3 text-sm font-medium text-cream hover:bg-accent disabled:bg-ink/30">
          {busy ? "Please wait…" : testSelected ? "Send WhatsApp test" : `Prepare COD request · ${formatPrice(total)}`}
        </button>
      </fieldset>
    </form>
  );
}
