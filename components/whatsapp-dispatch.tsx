"use client";

import { useRef, useState } from "react";
import { dispatchText } from "@/lib/whatsapp-dispatch-content";

type Message = { body: string; state: string; errorCode: string | null };
const api = "/api/admin/whatsapp/dispatch";
export function WhatsAppDispatch({ orderId, phone, tracking, onExpired }: {
  orderId: number; phone: string | null; tracking: string | null; onExpired: () => void;
}) {
  const [open, setOpen] = useState(false), [enabled, setEnabled] = useState(false), [loaded, setLoaded] = useState(false);
  const [courier, setCourier] = useState("");
  const [reviewing, setReviewing] = useState<{ orderId: number; courier: string; phone: string; tracking: string }>();
  const [message, setMessage] = useState<Message | null>(null), [error, setError] = useState("");
  const [busy, setBusy] = useState(false); const lock = useRef(false);
  async function run(send = false) {
    if (send && !reviewing) return;
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try {
      const response = await fetch(send ? api : `${api}?id=${orderId}`, send ? {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(reviewing),
      } : { cache: "no-store" });
      if (response.status === 401) { onExpired(); return; }
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Could not check the update.");
      if (!send) setEnabled(data.enabled);
      setLoaded(true); setMessage(data.message); setReviewing(undefined);
    } catch (caught) { setError(caught instanceof Error ? caught.message : "Refresh status before sending again."); }
    finally { lock.current = false; setBusy(false); }
  }
  return <div className="rounded-lg border border-ink/10 p-3">
    <button type="button" disabled={busy} className="text-accent underline disabled:opacity-50" onClick={() => {
      setOpen(value => !value); if (!open) void run();
    }}>WhatsApp dispatch update</button>
    {open && <div className="mt-3 space-y-3">
      {error && <p role="alert" className="text-red-700">{error}</p>}
      {busy && <p role="status">Checking WhatsApp…</p>}
      <button type="button" disabled={busy} className="text-accent underline disabled:opacity-50" onClick={() => void run()}>Refresh update status</button>
      {loaded && !enabled && <p>Dispatch messaging is awaiting template approval and activation.</p>}
      {message ? <>
        <p className="whitespace-pre-wrap break-words">{message.body}</p>
        <p>WhatsApp status: {message.state}{message.errorCode ? ` · Error ${message.errorCode}` : ""}</p>
        {["sending", "unknown"].includes(message.state) && <p>Delivery is uncertain. Refresh status before contacting the customer another way.</p>}
        {message.state === "failed" && <p>WhatsApp rejected this update. Review the inbox and contact the customer if needed.</p>}
      </> : loaded && enabled && phone && tracking && <form className="space-y-3" onSubmit={event => {
        event.preventDefault(); if (!reviewing) setReviewing({ orderId, courier: courier.trim(), phone, tracking }); else void run(true);
      }}>
        <p>Recipient: {phone} · Tracking number: {tracking}</p>
        <label className="block">Courier
          <input required maxLength={80} value={courier} disabled={busy || !!reviewing} onChange={event => setCourier(event.target.value)}
            className="mt-1 block rounded border border-ink/20 bg-white p-2" placeholder="For example, TCS" />
        </label>
        {reviewing && <div className="space-y-2 rounded-lg bg-accent/10 p-3">
          <p className="font-medium">Review message</p>
          <p>To: {reviewing.phone}</p>
          <p className="whitespace-pre-wrap break-words">{dispatchText(reviewing.orderId, reviewing.courier, reviewing.tracking)}</p>
          <p className="text-xs">A WhatsApp template delivery charge may apply. The customer receives the full update directly.</p>
        </div>}
        <button disabled={busy || !!error || !courier.trim()} className="rounded-full bg-ink px-4 py-2 text-cream disabled:opacity-50">
          {reviewing ? "Send dispatch update" : "Review WhatsApp update"}</button>
        {reviewing && <button type="button" disabled={busy} className="ml-3 underline" onClick={() => setReviewing(undefined)}>Edit courier</button>}
      </form>}
      {loaded && enabled && (!phone || !tracking) && <p>A customer phone number and saved tracking number are required.</p>}
    </div>}
  </div>;
}
