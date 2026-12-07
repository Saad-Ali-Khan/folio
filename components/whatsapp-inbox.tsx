"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { formatPrice } from "@/lib/format";

type Message = { id: string; direction: string; body: string; kind: string; state: string; errorCode: string | null; createdAt: string;
  media: { filename: string | null } | null };
type Thread = { phone: string; updatedAt: string; lastIncomingAt: string | null; unreadCount: number; needsReply: boolean; contactName: string | null };
type Conversation = { phone: string; messages: Message[]; older: string | null; windowUntil: string | null;
  requests: { id: string; orderId: number | null; totalCents: number; expiresAt: string; delivery: { name: string }; lines: { title: string; qty: number }[];
    messageState: string | null; confirmation: string | null }[];
  orders: { id: number; totalCents: number; status: string; fulfillmentStatus: string }[] };
const api = "/api/admin/whatsapp/inbox";
const style = "rounded-lg border border-ink/20 bg-white px-3 py-2 text-sm disabled:opacity-50";
const time = (value: string) => new Date(value).toLocaleString("en-PK", { timeZone: "Asia/Karachi", dateStyle: "medium", timeStyle: "short" });

function InboxAttachment({ message, onExpired }: { message: Message; onExpired?: () => void }) {
  const [url, setUrl] = useState(""), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const objectUrl = useRef("");
  const disposed = useRef(false);
  useEffect(() => {
    disposed.current = false;
    return () => { disposed.current = true; if (objectUrl.current) URL.revokeObjectURL(objectUrl.current); };
  }, []);
  const image = message.kind === "image";
  async function load() {
    if (busy || objectUrl.current) return;
    setBusy(true); setError("");
    try {
      const response = await fetch(`${api}/media?id=${message.id}`, { cache: "no-store" });
      if (response.status === 401) onExpired?.();
      if (!response.ok) { const result = await response.json(); throw new Error(result.error || "Could not load attachment."); }
      const blob = await response.blob();
      if (disposed.current) return;
      objectUrl.current = URL.createObjectURL(blob);
      setUrl(objectUrl.current);
    } catch (caught) { if (!disposed.current) setError(caught instanceof Error ? caught.message : "Could not load attachment."); }
    finally { if (!disposed.current) setBusy(false); }
  }
  return <div className="mt-2 space-y-2">
    {!url && <button type="button" className="text-accent underline disabled:opacity-50" disabled={busy} onClick={() => void load()}>
      {busy ? "Loading attachment…" : image ? "View photo" : `Load document${message.media?.filename ? `: ${message.media.filename}` : ""}`}</button>}
    {url && <>
      {/* Authenticated bytes stay in a local object URL; Next image optimization cannot forward the admin cookie. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image && <img src={url} alt="Customer attachment" className="max-h-80 max-w-full rounded-lg object-contain" />}
      <a href={url} download={message.media?.filename || (image ? "photo" : "document")} className="block text-accent underline">
        {image ? "Download photo" : `Download ${message.media?.filename || "document"}`}</a>
    </>}
    {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
  </div>;
}

export function WhatsAppInbox({ onExpired }: { onExpired?: () => void }) {
  const [open, setOpen] = useState(false), [enabled, setEnabled] = useState<boolean>();
  const [threads, setThreads] = useState<Thread[]>([]), [conversation, setConversation] = useState<Conversation>();
  const [search, setSearch] = useState(""), [body, setBody] = useState("");
  const [filter, setFilter] = useState("all");
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, [open]);
  const pending = useRef<{ id: string; phone: string; body: string } | null>(null);
  const lock = useRef(false);
  async function read(url: string) {
    const response = await fetch(url, { cache: "no-store" });
    if (response.status === 401) { setConversation(undefined); setThreads([]); onExpired?.(); }
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || "Could not load messages.");
    return result;
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError("");
    try { await action(); } catch (caught) { setError(caught instanceof Error ? caught.message : "Could not load messages."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function loadList(nextFilter = filter) {
    const data = await read(`${api}?search=${encodeURIComponent(search)}&filter=${nextFilter}`);
    setEnabled(data.enabled); setThreads(data.conversations || []);
  }
  async function loadThread(phone: string, older?: string) {
    const data = await read(`${api}?phone=${encodeURIComponent(phone)}${older ? `&before=${older}` : ""}`);
    if (!data.enabled) { setEnabled(false); setConversation(undefined); return; }
    setConversation(previous => older && previous?.phone === phone ? { ...data, messages: [...data.messages, ...previous.messages] } : data);
    const incomingIds = (data.messages as Message[]).filter(message => message.direction === "in").map(message => message.id);
    if (incomingIds.length) await markMessages(phone, incomingIds, "read");
    await loadList();
  }
  async function markMessages(phone: string, ids: string[], action: "read" | "handled") {
    const response = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, phone, ids }) });
    if (response.status === 401) { setConversation(undefined); setThreads([]); onExpired?.(); }
    if (!response.ok) { const result = await response.json(); throw new Error(result.error || "Could not update the conversation."); }
  }
  async function send(event: FormEvent) {
    event.preventDefault();
    if (!conversation || busy) return;
    await run(async () => {
      const saved = pending.current;
      const input = saved?.phone === conversation.phone && saved.body === body.trim() ? saved :
        { id: crypto.randomUUID(), phone: conversation.phone, body: body.trim(),
          replyTo: conversation.messages.filter(message => message.direction === "in").slice(-500).map(message => message.id) };
      pending.current = input;
      // Preserve the claim across reloads until the server reports its outcome.
      sessionStorage.setItem("folio-inbox-send", JSON.stringify({ id: input.id, phone: input.phone }));
      const response = await fetch(api, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(input) });
      const result = await response.json();
      if (response.status === 401) { setConversation(undefined); setThreads([]); onExpired?.(); }
      if (!response.ok) throw new Error(result.error || "Could not send. Refresh the conversation before trying again.");
      setBody(""); pending.current = null; sessionStorage.removeItem("folio-inbox-send");
      setNotice(result.message.state === "accepted" ? "Accepted by WhatsApp. Delivery is not confirmed yet." :
        ["unknown", "sending"].includes(result.message.state) ? "Delivery is uncertain. Refresh to check; do not resend the same message." :
        result.message.state === "failed" ? "WhatsApp rejected this message. Check its status before composing another reply." : `Message ${result.message.state}.`);
      await loadThread(conversation.phone);
    });
  }
  const until = conversation?.windowUntil;
  const canReply = !!until && new Date(until).getTime() > now + 5000;
  return <section className="mt-8 rounded-xl border border-ink/10 bg-white/50 p-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="font-display text-2xl">WhatsApp inbox</h2>
      <button type="button" className="text-sm text-accent underline disabled:opacity-50" disabled={busy} onClick={() => {
        if (open) { setOpen(false); return; }
        setOpen(true); void run(async () => {
          const saved = sessionStorage.getItem("folio-inbox-send");
          if (saved) { sessionStorage.removeItem("folio-inbox-send"); setNotice("A previous send may have completed. Open its conversation and refresh before sending again."); }
          await loadList();
        });
      }}>{open ? "Close inbox" : "Open inbox"}</button>
    </div>
    {open && <div className="mt-4 space-y-4">
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      {notice && <p role="status" className="text-sm text-accent">{notice}</p>}
      {enabled === false ? <p className="text-sm">The inbox is not enabled yet. Messages and replies will appear here after setup.</p> : <>
        <form className="flex flex-wrap gap-2" onSubmit={event => { event.preventDefault(); void run(() => loadList()); }}>
          <label className="sr-only" htmlFor="inbox-search">Search conversations by phone number</label>
          <input id="inbox-search" type="tel" maxLength={16} value={search} onChange={e => setSearch(e.target.value)} placeholder="Search phone number" className={style} />
          <button disabled={busy} className={style}>Search</button>
          <button type="button" disabled={busy} className={style} onClick={() => void run(async () => { if (conversation) await loadThread(conversation.phone); else await loadList(); })}>Refresh messages</button>
        </form>
        <div className="flex flex-wrap items-center gap-2 text-sm" aria-label="Filter conversations">
          {[["all", "All"], ["unread", "Unread"], ["needs_reply", "Needs reply"]].map(([value, label]) => <button key={value} type="button"
            aria-pressed={filter === value} disabled={busy} className={`${style} ${filter === value ? "border-accent text-accent" : ""}`}
            onClick={() => { setFilter(value); void run(() => loadList(value)); }}>{label}</button>)}
          <span className="text-xs text-ink/60">{threads.reduce((total, thread) => total + thread.unreadCount, 0)} unread messages in this list</span>
        </div>
        <p className="text-xs text-ink/60">Up to 50 recent conversations. Search by number for older conversations. Refresh to see new messages. All times PKT.</p>
        <div className="grid gap-4 lg:grid-cols-[220px_1fr]">
          <ul className="max-h-96 overflow-y-auto divide-y divide-ink/10 rounded-lg border border-ink/10">
            {!threads.length && <li className="p-3 text-sm">No conversations found.</li>}
            {threads.map(thread => <li key={thread.phone}><button type="button" disabled={busy} aria-pressed={thread.phone === conversation?.phone}
              className={`w-full p-3 text-left text-sm disabled:opacity-50 ${thread.phone === conversation?.phone ? "bg-accent/10" : "hover:bg-cream"}`}
              onClick={() => void run(async () => { setBody(""); setNotice(""); pending.current = null; await loadThread(thread.phone); })}>
              {thread.contactName && <strong className="block break-words">{thread.contactName}</strong>}
              <span className="block">{thread.phone}</span>
              <span className="mt-1 flex flex-wrap gap-1">
                {thread.unreadCount > 0 && <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-white">{thread.unreadCount} unread</span>}
                {thread.needsReply && <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900">Needs reply</span>}
              </span>
              <span className="mt-1 block text-xs text-ink/60">{time(thread.updatedAt)}</span></button></li>)}
          </ul>
          {conversation ? <div className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-medium">{conversation.phone}</h3>
              <button type="button" className={style} disabled={busy || !conversation.messages.some(message => message.direction === "in")}
                onClick={() => void run(async () => {
                  const ids = conversation.messages.filter(message => message.direction === "in").slice(-500).map(message => message.id);
                  await markMessages(conversation.phone, ids, "handled");
                  setNotice("Displayed customer messages marked handled. New incoming messages will need attention again.");
                  await loadThread(conversation.phone);
                })}>Mark handled</button>
            </div>
            <div className="max-h-[32rem] space-y-3 overflow-y-auto rounded-lg border border-ink/10 p-3" aria-label="Conversation messages">
              {conversation.older && <button type="button" className="text-sm text-accent underline" disabled={busy}
                onClick={() => void run(() => loadThread(conversation.phone, conversation.older!))}>Load older messages</button>}
              {conversation.messages.map(message => <article key={message.id} className={`max-w-[95%] rounded-lg p-3 text-sm ${message.direction === "out" ? "ml-auto bg-accent/10" : "mr-auto bg-white"}`}>
                <p className="mb-1 text-xs font-medium">{message.direction === "out" ? "Shop" : "Customer"}</p>
                <p className="whitespace-pre-wrap break-words">{message.body}</p>
                {message.direction === "in" && message.media && <InboxAttachment message={message} onExpired={onExpired} />}
                <p className="mt-2 text-xs text-ink/60">{time(message.createdAt)} · {message.state}{message.errorCode ? ` · Error ${message.errorCode}` : ""}</p>
                {message.kind === "cod_ack" && <p className="mt-1 text-xs text-ink/60">Automatic order acknowledgment</p>}
                {message.kind === "dispatch_update" && <p className="mt-1 text-xs text-ink/60">Order dispatch update</p>}
                {["queued", "not_sent"].includes(message.state) && <p className="mt-1 text-xs text-amber-900">{message.state === "queued"
                  ? "Waiting for the confirmation callback to finish. Refresh before replying manually."
                  : "Acknowledgment was not sent. Review this conversation and contact the customer if needed."}</p>}
                {["unknown", "sending"].includes(message.state) && <p className="mt-1 text-xs text-amber-900">Delivery uncertain. Refresh before sending again.</p>}
              </article>)}
            </div>
            <form onSubmit={send} className="space-y-2">
              <p className="text-sm">{canReply ? `Replies available until ${time(until!)} PKT.` : "Reply window closed. An approved template is required to restart this conversation; template sending is not available in this inbox yet."}</p>
              <label htmlFor="inbox-reply" className="sr-only">Reply to {conversation.phone}</label>
              <textarea id="inbox-reply" value={body} onChange={e => setBody(e.target.value)} maxLength={4096} rows={3} required disabled={busy || !canReply}
                className={`${style} w-full`} placeholder="Reply to this customer" />
              <button disabled={busy || !canReply || !body.trim()} className="rounded-full bg-accent px-4 py-2 text-sm text-white disabled:opacity-50">{busy ? "Working…" : "Send reply"}</button>
            </form>
            <details className="rounded-lg border border-ink/10 p-3 text-sm"><summary className="cursor-pointer font-medium">Recent COD requests and orders</summary>
              <p className="mt-2 text-xs text-ink/60">Matched by phone number. Review delivery details before changing an order.</p>
              {!conversation.requests.length && !conversation.orders.length && <p className="mt-2">No matching requests or orders.</p>}
              {conversation.requests.map(request => <div key={request.id} className="mt-3 border-t border-ink/10 pt-2">
                <p>Request {request.id} · {request.delivery.name} · {formatPrice(request.totalCents)}</p>
                <p>{request.orderId ? `Linked order #${request.orderId}` : new Date(request.expiresAt).getTime() <= now ? "Expired" : "Awaiting confirmation"}
                  {request.confirmation ? ` · ${request.confirmation}` : ""}{request.messageState ? ` · Message ${request.messageState}` : ""}</p>
                <ul>{request.lines.map((line, index) => <li key={index}>{line.qty} × {line.title}</li>)}</ul>
              </div>)}
              {conversation.orders.map(order => <p key={order.id} className="mt-3">Order #{order.id} · {formatPrice(order.totalCents)} · {order.status} · {order.fulfillmentStatus}</p>)}
            </details>
          </div> : <p className="p-3 text-sm text-ink/60">Choose a conversation to read and reply.</p>}
        </div>
      </>}
    </div>}
  </section>;
}
