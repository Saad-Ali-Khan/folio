import { createHash } from "node:crypto";
import { and, eq, isNull, sql } from "drizzle-orm";
import type { Database } from "./db";
import { codRequests, codWhatsApp, type CodDelivery } from "./db/schema";
import { approveCodRequest, codWhatsAppNumber, createCodRequest, pakistaniMobile } from "./cod-order";
import { CheckoutError } from "./order-service";
import { consumeRequestLimit } from "./request-limits";
import { queueCodAcknowledgment, deliverCodAcknowledgment } from "./whatsapp-ack";

export const COD_CONSENT_VERSION = "cod-confirmation-2026-12-02";
export const COD_CONSENT_TEXT = "I agree to receive WhatsApp messages from OldBookShop to confirm and manage this order request.";

export function whatsAppCodConfig() {
  if (process.env.WHATSAPP_COD_ENABLED !== "true") return null;
  const provider = process.env.WHATSAPP_PROVIDER?.trim() || "meta";
  const sender = codWhatsAppNumber();
  const token = (provider === "ycloud" ? process.env.YCLOUD_API_KEY : process.env.WHATSAPP_ACCESS_TOKEN)?.trim();
  const phoneId = provider === "ycloud" && sender ? `ycloud:${sender}` : process.env.WHATSAPP_PHONE_NUMBER_ID?.trim() ?? "";
  const template = process.env.WHATSAPP_COD_TEMPLATE?.trim() || "folio_cod_confirm";
  const language = process.env.WHATSAPP_COD_LANGUAGE?.trim() || "en";
  if (!["meta", "ycloud"].includes(provider) || !token ||
      (provider === "ycloud" ? !sender || !process.env.YCLOUD_WEBHOOK_SECRET :
        !/^\d+$/.test(phoneId) || !process.env.WHATSAPP_APP_SECRET || !process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN) ||
      !/^[a-z0-9_]{1,512}$/.test(template) || !/^[a-z]{2,3}(?:_[A-Z]{2})?$/.test(language)) {
    throw new CheckoutError("WhatsApp confirmation is temporarily unavailable. Please try again later.", 503);
  }
  return { provider, token, phoneId, sender, template, language };
}

type Config = NonNullable<ReturnType<typeof whatsAppCodConfig>>;

export async function sendCodTemplate(config: Config, reference: string, phone: string, totalCents: number) {
  // No transport retry: Meta can deliver even when its response is lost.
  try {
    const response = await fetch(config.provider === "ycloud" ? "https://api.ycloud.com/v2/whatsapp/messages/sendDirectly" :
      `https://graph.facebook.com/v25.0/${config.phoneId}/messages`, {
      method: "POST",
      headers: config.provider === "ycloud" ? { "X-API-Key": config.token, "Content-Type": "application/json" } :
        { Authorization: `Bearer ${config.token}`, "Content-Type": "application/json" },
      signal: AbortSignal.timeout(10_000),
      body: JSON.stringify({
        ...(config.provider === "ycloud" ? { from: `+${config.sender}`, to: phone, externalId: reference } :
          { messaging_product: "whatsapp", to: phone.slice(1), biz_opaque_callback_data: reference }),
        type: "template",
        template: { name: config.template, language: { code: config.language }, components: [
          { type: "body", parameters: [
            { type: "text", text: reference },
            { type: "text", text: `Rs ${(totalCents / 100).toLocaleString("en-PK", { maximumFractionDigits: 2 })}` },
          ] },
          { type: "button", sub_type: "quick_reply", index: "0", parameters: [
            { type: "payload", payload: `folio:confirm:${reference}` },
          ] },
        ] },
      }),
    });
    const result = await response.json().catch(() => null);
    const id = config.provider === "ycloud" ? result?.wamid : result?.messages?.[0]?.id;
    if (response.ok && typeof id === "string" && id.length > 0 && id.length <= 512) return { state: "accepted", messageId: id };
    // YCloud may acknowledge its own message ID before the WhatsApp wamid is
    // available. A signed status event supplies it; never use provider ID as context.
    if (config.provider === "ycloud" && response.ok && typeof result?.id === "string" && result.id && result.status !== "failed") {
      return { state: "accepted" };
    }
    return { state: response.status >= 400 && response.status < 500 ? "failed" : "unknown" };
  } catch {
    return { state: "unknown" };
  }
}

export async function initiateCodWhatsApp(db: Database, config: Config, input: {
  key: string; phone: string; delivery: CodDelivery; items: { id: number; qty: number }[]; totalCents: number;
}) {
  const fingerprint = createHash("sha256").update(JSON.stringify({
    phone: input.phone, delivery: input.delivery,
    items: [...input.items].sort((a, b) => a.id - b.id), totalCents: input.totalCents,
  })).digest("hex");
  const claim = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'cod-whatsapp:' + input.key}))`);
    const [previous] = await tx.select().from(codWhatsApp).where(eq(codWhatsApp.checkoutKey, input.key));
    if (previous) {
      if (previous.fingerprint !== fingerprint) throw new CheckoutError("This checkout changed. Start a new request.", 409);
      const [request] = await tx.select().from(codRequests).where(eq(codRequests.id, previous.requestId));
      if (!request || request.expiresAt.getTime() <= Date.now()) throw new CheckoutError("This request expired. Start a new request.", 410);
      return { request, send: false, state: previous.state };
    }
    // Account-wide safety budget as well as the checkout IP/recipient limits.
    if (!await consumeRequestLimit(tx, `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`, 50, 86400)) {
      throw new CheckoutError("WhatsApp confirmation is busy. Please contact the shop or try again tomorrow.", 429);
    }
    const request = await createCodRequest(tx as Database, input.phone, input.delivery, input.items, input.totalCents);
    await tx.insert(codWhatsApp).values({
      requestId: request.id, checkoutKey: input.key, fingerprint, consentVersion: COD_CONSENT_VERSION,
      phoneNumberId: config.phoneId, templateName: config.template,
    });
    return { request, send: true, state: "sending" };
  });
  let state = claim.state;
  if (claim.send) {
    const result = await sendCodTemplate(config, claim.request.id, claim.request.phone, claim.request.totalCents);
    // A faster delivery callback must never be overwritten by the send response.
    const [updated] = await db.update(codWhatsApp).set({ ...result, updatedAt: new Date() })
      .where(and(eq(codWhatsApp.requestId, claim.request.id), eq(codWhatsApp.state, "sending"), isNull(codWhatsApp.messageId)))
      .returning();
    const current = updated ?? (await db.select().from(codWhatsApp).where(eq(codWhatsApp.requestId, claim.request.id)))[0];
    state = current?.state ?? "unknown";
  }
  return { request: claim.request, state };
}

type IncomingMessage = { from?: unknown; id?: unknown; type?: unknown;
  button?: { payload?: unknown }; context?: { id?: unknown } };
type DeliveryStatus = { id?: unknown; status?: unknown; recipient_id?: unknown; biz_opaque_callback_data?: unknown };
type MessageChange = { field?: unknown; value?: { messaging_product?: unknown;
  metadata?: { phone_number_id?: unknown }; messages?: IncomingMessage[]; statuses?: DeliveryStatus[] } };

export async function processCodWhatsAppEvent(db: Database, event: { entry: { changes?: MessageChange[] }[] }) {
  const config = whatsAppCodConfig();
  if (!config) return;
  for (const entry of event.entry) for (const change of entry?.changes ?? []) {
    const value = change?.value;
    if (change.field !== "messages" || value?.messaging_product !== "whatsapp" ||
        value.metadata?.phone_number_id !== config.phoneId) continue;
    for (const status of value.statuses ?? []) {
      const reference = status.biz_opaque_callback_data;
      const phone = pakistaniMobile(status.recipient_id);
      if (typeof reference !== "string" || !/^[A-F0-9]{12}$/.test(reference) || !phone ||
          typeof status.id !== "string" || status.id.length > 512 ||
          !["sent", "delivered", "read", "failed"].includes(String(status.status))) continue;
      await db.transaction(async tx => {
        const [row] = await tx.select({ message: codWhatsApp, request: codRequests }).from(codWhatsApp)
          .innerJoin(codRequests, eq(codRequests.id, codWhatsApp.requestId))
          .where(eq(codWhatsApp.requestId, reference)).for("update");
        if (!row || row.request.phone !== phone || row.message.phoneNumberId !== config.phoneId ||
            (row.message.messageId && row.message.messageId !== status.id)) return;
        const rank: Record<string, number> = { sending: 0, unknown: 0, accepted: 0, sent: 1, failed: 2, delivered: 3, read: 4 };
        if (rank[String(status.status)] < rank[row.message.state]) return;
        await tx.update(codWhatsApp).set({ state: String(status.status), messageId: status.id as string, updatedAt: new Date() })
          .where(eq(codWhatsApp.requestId, reference));
      });
    }
    for (const message of value.messages ?? []) {
      if (message.type !== "button" || typeof message.button?.payload !== "string" ||
          typeof message.id !== "string" || message.id.length > 512 || typeof message.context?.id !== "string") continue;
      const reference = message.button.payload.match(/^folio:confirm:([A-F0-9]{12})$/)?.[1];
      const phone = pakistaniMobile(message.from);
      if (!reference || !phone) continue;
      const [saved] = await db.select().from(codWhatsApp).where(and(
        eq(codWhatsApp.requestId, reference), eq(codWhatsApp.phoneNumberId, config.phoneId),
      ));
      if (!saved) continue;
      if (!saved.messageId) {
        const [request] = await db.select().from(codRequests).where(eq(codRequests.id, reference));
        // Preserve a fast reply until the send response/status callback records
        // its WhatsApp ID. The provider will retry this non-2xx callback.
        if (request?.phone === phone && request.expiresAt.getTime() > Date.now()) throw new Error("WhatsApp message context pending");
        continue;
      }
      if (saved.messageId !== message.context.id) continue;
      try {
        // Existing transaction checks sender/expiry/prices/stock and reserves only once.
        await approveCodRequest(db, reference, phone, (tx, order, added) =>
          queueCodAcknowledgment(tx, reference, order, added, message.id as string));
        await db.update(codWhatsApp).set({ confirmation: "confirmed", updatedAt: new Date() })
          .where(eq(codWhatsApp.requestId, reference));
      } catch (error) {
        if (!(error instanceof CheckoutError)) throw error; // Retry temporary database faults via Meta.
        // Wrong senders must not change even the review flag.
        const [request] = await db.select().from(codRequests).where(eq(codRequests.id, reference));
        if (request?.phone === phone) await db.update(codWhatsApp).set({ confirmation: "needs_review", updatedAt: new Date() })
          .where(and(eq(codWhatsApp.requestId, reference), eq(codWhatsApp.confirmation, "pending")));
        continue;
      }
      await deliverCodAcknowledgment(db, reference);
    }
  }
}
