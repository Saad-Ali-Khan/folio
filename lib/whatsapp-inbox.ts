import { randomUUID } from "node:crypto";
import { and, desc, eq, lt, or, sql } from "drizzle-orm";
import type { Database } from "./db";
import { codRequests, codWhatsApp, orders, whatsAppMessages as messages } from "./db/schema";
import { consumeRequestLimit } from "./request-limits";
import { CheckoutError } from "./order-service";

const day = 86_400_000;
export const inboxPhone = (value: unknown) => typeof value === "string" && /^\+?[1-9]\d{7,14}$/.test(value)
  ? `+${value.replace(/^\+/, "")}` : null;
export function inboxConfig() {
  if (process.env.WHATSAPP_INBOX_ENABLED !== "true") return null;
  const phoneId = process.env.WHATSAPP_PHONE_NUMBER_ID?.trim();
  const token = process.env.WHATSAPP_ACCESS_TOKEN?.trim();
  if ((process.env.WHATSAPP_PROVIDER || "meta") !== "meta" || !phoneId || !/^\d+$/.test(phoneId) || !token ||
      !process.env.WHATSAPP_APP_SECRET || !process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) {
    throw new CheckoutError("WhatsApp inbox is temporarily unavailable.", 503);
  }
  return { phoneId, token };
}
type Config = NonNullable<ReturnType<typeof inboxConfig>>;
type Event = { entry: { changes?: { field?: string; value?: {
  messaging_product?: string; metadata?: { phone_number_id?: string };
  messages?: { id?: string; from?: string; timestamp?: string; type?: string;
    text?: { body?: string }; button?: { text?: string }; interactive?: { button_reply?: { title?: string }; list_reply?: { title?: string } } }[];
  statuses?: { id?: string; recipient_id?: string; status?: string; biz_opaque_callback_data?: string; errors?: { code?: number }[] }[];
} }[] }[] };

// Called only after the existing receiver authenticates the exact raw bytes.
export async function receiveInboxEvent(db: Database, event: Event) {
  const config = inboxConfig();
  if (!config) return;
  for (const entry of event.entry) for (const change of entry?.changes ?? []) {
    const value = change?.value;
    if (change.field !== "messages" || value?.messaging_product !== "whatsapp" || value.metadata?.phone_number_id !== config.phoneId) continue;
    for (const message of value.messages ?? []) {
      const phone = inboxPhone(message.from);
      const seconds = Number(message.timestamp);
      // Use provider time, not retry arrival time, to avoid reopening old windows.
      if (!phone || typeof message.id !== "string" || !message.id || message.id.length > 512 ||
          !Number.isInteger(seconds) || seconds <= 0 || seconds * 1000 > Date.now() + 300_000 ||
          message.type === "reaction" || message.type === "system") continue;
      const kind = ["text", "button", "interactive"].includes(message.type || "") ? message.type! : "unsupported";
      const body = message.type === "text" ? message.text?.body : message.type === "button" ? message.button?.text :
        message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title;
      await db.insert(messages).values({ id: randomUUID(), phoneNumberId: config.phoneId, phone, direction: "in",
        providerId: message.id, body: typeof body === "string" ? body.slice(0, 4096) : "Attachment or message type not supported in this inbox.",
        kind, state: "received", occurredAt: new Date(Math.min(seconds * 1000, Date.now())) })
        .onConflictDoNothing({ target: [messages.phoneNumberId, messages.providerId] });
    }
    for (const status of value.statuses ?? []) {
      const phone = inboxPhone(status.recipient_id);
      if (!phone || typeof status.id !== "string" || !status.id || status.id.length > 512 ||
          !["sent", "delivered", "read", "failed"].includes(status.status || "")) continue;
      const reference = status.biz_opaque_callback_data?.match(/^inbox:([a-f0-9-]{36})$/)?.[1];
      await db.transaction(async tx => {
        const [row] = await tx.select().from(messages).where(and(eq(messages.phoneNumberId, config.phoneId),
          eq(messages.phone, phone), eq(messages.direction, "out"),
          reference ? eq(messages.id, reference) : eq(messages.providerId, status.id!))).for("update");
        if (!row || row.providerId && row.providerId !== status.id) return;
        const rank: Record<string, number> = { sending: 0, unknown: 0, accepted: 0, sent: 1, failed: 2, delivered: 3, read: 4 };
        if (rank[status.status!] < rank[row.state]) return;
        await tx.update(messages).set({ providerId: status.id, state: status.status!,
          errorCode: status.status === "failed" && Number.isInteger(status.errors?.[0]?.code) ? String(status.errors![0].code) : null })
          .where(eq(messages.id, row.id));
      });
    }
  }
}

export async function replyWindow(db: Database, config: Config, phone: string) {
  const [latest] = await db.select({ at: messages.occurredAt }).from(messages).where(and(
    eq(messages.phoneNumberId, config.phoneId), eq(messages.phone, phone), eq(messages.direction, "in"),
  )).orderBy(desc(messages.occurredAt)).limit(1);
  return latest ? new Date(latest.at.getTime() + day) : null;
}

export async function sendInboxReply(db: Database, input: { id: string; phone: string; body: string }) {
  const config = inboxConfig();
  if (!config) throw new CheckoutError("WhatsApp inbox is not enabled.", 503);
  const phone = inboxPhone(input.phone), body = input.body.trim();
  if (!phone || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(input.id) || !body || body.length > 4096) {
    throw new CheckoutError("Enter a message of up to 4,096 characters in an existing conversation.", 400);
  }
  const claim = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'inbox:' + input.id}))`);
    const [previous] = await tx.select().from(messages).where(eq(messages.id, input.id));
    if (previous) {
      if (previous.direction !== "out" || previous.phoneNumberId !== config.phoneId || previous.phone !== phone || previous.body !== body) {
        throw new CheckoutError("This send request changed. Refresh the conversation.", 409);
      }
      return { row: previous, send: false };
    }
    const until = await replyWindow(tx as Database, config, phone);
    if (!until || until.getTime() <= Date.now() + 5000) throw new CheckoutError("The reply window is closed. An approved template is required to restart this conversation.", 409);
    if (!await consumeRequestLimit(tx, `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`, 50, 86400) ||
        !await consumeRequestLimit(tx, `inbox:reply:${phone}`, 10, 60)) throw new CheckoutError("Message limit reached. Try again later.", 429);
    const [row] = await tx.insert(messages).values({ id: input.id, phoneNumberId: config.phoneId, phone,
      direction: "out", body, state: "sending", occurredAt: new Date() }).returning();
    return { row, send: true };
  });
  if (!claim.send) return claim.row;
  let state = "unknown", providerId: string | undefined, errorCode: string | undefined;
  try {
    const response = await fetch(`https://graph.facebook.com/v25.0/${config.phoneId}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000), body: JSON.stringify({ messaging_product: "whatsapp", to: phone.slice(1),
        type: "text", text: { preview_url: false, body }, biz_opaque_callback_data: `inbox:${input.id}` }),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && typeof result?.messages?.[0]?.id === "string" && result.messages[0].id.length > 0 && result.messages[0].id.length <= 512) {
      state = "accepted"; providerId = result.messages[0].id;
    } else if (response.status >= 400 && response.status < 500) {
      state = "failed"; errorCode = Number.isInteger(result?.error?.code) ? String(result.error.code) : undefined;
    }
  } catch { /* An ambiguous transport result must never trigger an automatic resend. */ }
  const [updated] = await db.update(messages).set({ state, providerId, errorCode }).where(and(
    eq(messages.id, input.id), eq(messages.state, "sending"),
  )).returning();
  return updated ?? (await db.select().from(messages).where(eq(messages.id, input.id)))[0];
}

export async function inboxConversations(db: Database, config: Config, search: string) {
  // Bounds both the displayed page and the search input. No message bodies are exposed in the list.
  return db.select({ phone: messages.phone, updatedAt: sql<Date>`max(${messages.createdAt})`,
    lastIncomingAt: sql<Date | null>`max(case when ${messages.direction} = 'in' then ${messages.occurredAt} end)` })
    .from(messages).where(and(eq(messages.phoneNumberId, config.phoneId), search ? sql`${messages.phone} like ${'%' + search + '%'}` : undefined))
    .groupBy(messages.phone).orderBy(desc(sql`max(${messages.createdAt})`)).limit(50);
}

export async function inboxConversation(db: Database, config: Config, phone: string, before?: string) {
  const base = and(eq(messages.phoneNumberId, config.phoneId), eq(messages.phone, phone));
  const [cursor] = before ? await db.select().from(messages).where(and(base, eq(messages.id, before))) : [];
  if (before && !cursor) throw new CheckoutError("Message page expired. Refresh the conversation.", 400);
  const rows = await db.select().from(messages).where(and(base, cursor ? or(lt(messages.createdAt, cursor.createdAt),
    and(eq(messages.createdAt, cursor.createdAt), lt(messages.id, cursor.id))) : undefined))
    .orderBy(desc(messages.createdAt), desc(messages.id)).limit(61);
  const more = rows.length > 60, page = rows.slice(0, 60).reverse();
  const requests = await db.select({ id: codRequests.id, orderId: codRequests.orderId, totalCents: codRequests.totalCents,
    expiresAt: codRequests.expiresAt, delivery: codRequests.delivery, lines: codRequests.lines,
    messageState: codWhatsApp.state, confirmation: codWhatsApp.confirmation }).from(codRequests)
    .leftJoin(codWhatsApp, eq(codWhatsApp.requestId, codRequests.id)).where(eq(codRequests.phone, phone))
    .orderBy(desc(codRequests.expiresAt)).limit(5);
  const recentOrders = await db.select({ id: orders.id, totalCents: orders.totalCents, status: orders.status,
    fulfillmentStatus: orders.fulfillmentStatus }).from(orders).where(eq(orders.phone, phone)).orderBy(desc(orders.id)).limit(5);
  return { messages: page, older: more ? page[0].id : null, windowUntil: await replyWindow(db, config, phone), requests, orders: recentOrders };
}
