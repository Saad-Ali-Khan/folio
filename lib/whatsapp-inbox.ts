import { randomUUID } from "node:crypto";
import { and, desc, eq, inArray, isNull, lt, or, sql } from "drizzle-orm";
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
  contacts?: { wa_id?: string; profile?: { name?: string } }[];
  messages?: { id?: string; from?: string; timestamp?: string; type?: string;
    image?: { id?: string; mime_type?: string; sha256?: string; caption?: string };
    document?: { id?: string; mime_type?: string; sha256?: string; caption?: string; filename?: string };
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
      const attachment = message.type === "image" ? message.image : message.type === "document" ? message.document : undefined;
      const media = attachment && typeof attachment.id === "string" && /^\d{1,64}$/.test(attachment.id) &&
        typeof attachment.mime_type === "string" && attachment.mime_type.length <= 160 &&
        typeof attachment.sha256 === "string" && (/^[a-f0-9]{64}$/i.test(attachment.sha256) || /^[A-Za-z0-9+/]{43}=$/.test(attachment.sha256))
        ? { id: attachment.id, mime: attachment.mime_type.toLowerCase(), sha256: attachment.sha256,
          filename: "filename" in attachment && typeof attachment.filename === "string" ? attachment.filename.slice(0, 240) : null } : null;
      const kind = media ? message.type! : ["text", "button", "interactive"].includes(message.type || "") ? message.type! : "unsupported";
      const body = message.type === "text" ? message.text?.body : message.type === "button" ? message.button?.text :
        attachment?.caption ?? message.interactive?.button_reply?.title ?? message.interactive?.list_reply?.title;
      const name = value.contacts?.find(contact => inboxPhone(contact.wa_id) === phone)?.profile?.name;
      await db.insert(messages).values({ id: randomUUID(), phoneNumberId: config.phoneId, phone, direction: "in",
        providerId: message.id, body: typeof body === "string" ? body.slice(0, 4096) : media ? (kind === "image" ? "Photo" : "Document") : "Attachment or message type not supported in this inbox.",
        media,
        kind, state: "received", contactName: typeof name === "string" ? name.trim().slice(0, 120) || null : null,
        occurredAt: new Date(Math.min(seconds * 1000, Date.now())) })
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

export async function sendInboxReply(db: Database, input: { id: string; phone: string; body: string; replyTo?: string[] }) {
  const config = inboxConfig();
  if (!config) throw new CheckoutError("WhatsApp inbox is not enabled.", 503);
  const phone = inboxPhone(input.phone), body = input.body.trim();
  if (!phone || !/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(input.id) || !body || body.length > 4096) {
    throw new CheckoutError("Enter a message of up to 4,096 characters in an existing conversation.", 400);
  }
  if (input.replyTo !== undefined && (!Array.isArray(input.replyTo) || input.replyTo.length > 500 || input.replyTo.some(id => typeof id !== "string" || !/^[a-f0-9-]{36}$/i.test(id)))) {
    throw new CheckoutError("Refresh the conversation before replying.", 400);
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
    const observed = input.replyTo?.length ? await tx.select({ id: messages.id }).from(messages).where(and(
      eq(messages.phoneNumberId, config.phoneId), eq(messages.phone, phone), eq(messages.direction, "in"), inArray(messages.id, input.replyTo),
    )) : [];
    const [row] = await tx.insert(messages).values({ id: input.id, phoneNumberId: config.phoneId, phone, replyTo: observed.map(message => message.id),
      direction: "out", body, state: "sending", occurredAt: new Date() }).returning();
    return { row, send: true };
  });
  if (!claim.send) return claim.row;
  return dispatchInboxMessage(db, config, claim.row);
}

export async function dispatchInboxMessage(db: Database, config: Config, message: typeof messages.$inferSelect,
  template?: { name: string; language: { code: string }; components: { type: string; parameters: { type: string; text: string }[] }[] }) {
  const { id, phone, body } = message;
  let state = "unknown", providerId: string | undefined, errorCode: string | undefined;
  try {
    const response = await fetch(`https://graph.facebook.com/v25.0/${config.phoneId}/messages`, {
      method: "POST", headers: { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      redirect: "manual", signal: AbortSignal.timeout(10_000), body: JSON.stringify({ messaging_product: "whatsapp", to: phone.slice(1),
        ...(template ? { type: "template", template } : { type: "text", text: { preview_url: false, body } }), biz_opaque_callback_data: `inbox:${id}` }),
    });
    const result = await response.json().catch(() => null);
    if (response.ok && typeof result?.messages?.[0]?.id === "string" && result.messages[0].id.length > 0 && result.messages[0].id.length <= 512) {
      state = "accepted"; providerId = result.messages[0].id;
    } else if (response.status >= 400 && response.status < 500) {
      state = "failed"; errorCode = Number.isInteger(result?.error?.code) ? String(result.error.code) : undefined;
    }
  } catch { /* An ambiguous transport result must never trigger an automatic resend. */ }
  const [updated] = await db.update(messages).set({ state, providerId, errorCode }).where(and(
    eq(messages.id, id), eq(messages.state, "sending"),
  )).returning();
  return updated ?? (await db.select().from(messages).where(eq(messages.id, id)))[0];
}

export async function sendQueuedAcknowledgment(db: Database, id: string) {
  const config = inboxConfig();
  if (!config) return;
  const claim = await db.transaction(async tx => {
    const [row] = await tx.select().from(messages).where(and(eq(messages.id, id),
      eq(messages.phoneNumberId, config.phoneId), eq(messages.direction, "out"), eq(messages.kind, "cod_ack"))).for("update");
    if (!row || row.state !== "queued") return null;
    const until = await replyWindow(tx as Database, config, row.phone);
    let blocked: string | null = !until || until.getTime() <= Date.now() + 5000 ? "reply_window_closed" : null;
    if (!blocked && !await consumeRequestLimit(tx, `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`, 50, 86400)) blocked = "daily_limit";
    const [updated] = await tx.update(messages).set({ state: blocked ? "not_sent" : "sending", errorCode: blocked })
      .where(eq(messages.id, id)).returning();
    return blocked ? null : updated;
  });
  if (claim) return dispatchInboxMessage(db, config, claim);
}

export async function markInboxMessages(db: Database, config: Config, phone: string, ids: string[], handled: boolean) {
  if (!ids.length || ids.length > (handled ? 500 : 60) || ids.some(id => !/^[a-f0-9-]{36}$/i.test(id))) {
    throw new CheckoutError("Refresh the conversation before marking messages.", 400);
  }
  // Exact displayed IDs prevent a concurrent incoming message being cleared.
  const now = new Date();
  await db.update(messages).set({ readAt: sql`coalesce(${messages.readAt}, ${now})`,
    ...(handled ? { handledAt: sql`coalesce(${messages.handledAt}, ${now})` } : {}) }).where(and(
    eq(messages.phoneNumberId, config.phoneId), eq(messages.phone, phone), eq(messages.direction, "in"),
    inArray(messages.id, ids), handled ? undefined : isNull(messages.readAt),
  ));
}

export async function inboxConversations(db: Database, config: Config, search: string, filter = "all") {
  // Bounds both the displayed page and the search input. No message bodies are exposed in the list.
  const unreadCount = sql<number>`count(*) filter (where ${messages.direction} = 'in' and ${messages.readAt} is null)::int`;
  // An accepted reply suppresses attention while delivery is pending. A later
  // failed callback restores it; unknown/sending never count as a reply.
  // Explicit outer qualifiers matter: Drizzle removes interpolated column
  // qualifiers in select expressions, which would bind to the inner reply row.
  const needsReply = sql<boolean>`count(*) filter (where "whatsapp_messages"."direction" = 'in' and "whatsapp_messages"."handled_at" is null
    and not exists (select 1 from whatsapp_messages reply where reply.phone_number_id = "whatsapp_messages"."phone_number_id"
      and reply.phone = "whatsapp_messages"."phone" and reply.direction = 'out' and reply.state in ('accepted','sent','delivered','read')
      and reply.reply_to @> jsonb_build_array("whatsapp_messages"."id"))) > 0`;
  return db.select({ phone: messages.phone, updatedAt: sql<Date>`max(${messages.createdAt})`,
    unreadCount, needsReply,
    contactName: sql<string | null>`(array_agg(${messages.contactName} order by ${messages.createdAt} desc, ${messages.id} desc)
      filter (where ${messages.contactName} is not null))[1]`,
    lastIncomingAt: sql<Date | null>`max(case when ${messages.direction} = 'in' then ${messages.occurredAt} end)` })
    .from(messages).where(and(eq(messages.phoneNumberId, config.phoneId), search ? sql`${messages.phone} like ${'%' + search + '%'}` : undefined))
    .groupBy(messages.phone).having(filter === "unread" ? sql`${unreadCount} > 0` : filter === "needs_reply" ? needsReply : undefined)
    .orderBy(desc(sql`max(${messages.createdAt})`)).limit(50);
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
