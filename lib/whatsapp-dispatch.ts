import { createHash } from "node:crypto";
import { and, eq, sql } from "drizzle-orm";
import type { Database } from "./db";
import { codRequests, codWhatsApp, orders, whatsAppMessages } from "./db/schema";
import { CheckoutError } from "./order-service";
import { consumeRequestLimit } from "./request-limits";
import { dispatchInboxMessage, inboxConfig, inboxPhone } from "./whatsapp-inbox";
import { DISPATCH_TEMPLATE_LANGUAGE, DISPATCH_TEMPLATE_NAME, dispatchText } from "./whatsapp-dispatch-content";

function config() {
  if (process.env.WHATSAPP_DISPATCH_ENABLED !== "true") return null;
  return inboxConfig();
}
// One durable claim per order and shop, across requests, browsers and transport uncertainty.
function claimId(phoneId: string, orderId: number) {
  const hash = createHash("sha256").update(`folio:dispatch:v1:${phoneId}:${orderId}`).digest();
  hash[6] = (hash[6] & 15) | 64; hash[8] = (hash[8] & 63) | 128;
  const hex = hash.subarray(0, 16).toString("hex");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
export async function dispatchUpdateState(db: Database, orderId: number) {
  const active = config();
  if (!active) return { enabled: false, message: null };
  const [message] = await db.select({ id: whatsAppMessages.id, body: whatsAppMessages.body, state: whatsAppMessages.state,
    errorCode: whatsAppMessages.errorCode }).from(whatsAppMessages).where(and(
    eq(whatsAppMessages.id, claimId(active.phoneId, orderId)), eq(whatsAppMessages.phoneNumberId, active.phoneId),
    eq(whatsAppMessages.kind, "dispatch_update"), eq(whatsAppMessages.direction, "out")));
  return { enabled: true, message: message ?? null };
}

export async function sendDispatchUpdate(db: Database, input: { orderId: number; courier: string; tracking: string; phone: string }) {
  const active = config();
  if (!active) throw new CheckoutError("Dispatch messaging is not enabled. Template approval and activation are required.", 503);
  const courier = input.courier.trim(), phone = inboxPhone(input.phone);
  if (!Number.isSafeInteger(input.orderId) || input.orderId < 1 || input.orderId > 2147483647 || !phone ||
      !courier || courier.length > 80 || /[\p{Cc}\p{Cf}]/u.test(courier) || !input.tracking || input.tracking.length > 200 || /[\p{Cc}\p{Cf}]/u.test(input.tracking)) {
    throw new CheckoutError("Enter a courier name and refresh the order's phone and tracking details.", 400);
  }
  const id = claimId(active.phoneId, input.orderId);
  const claim = await db.transaction(async tx => {
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${'dispatch:' + id}))`);
    const [previous] = await tx.select().from(whatsAppMessages).where(eq(whatsAppMessages.id, id));
    if (previous) {
      if (previous.kind !== "dispatch_update" || previous.phoneNumberId !== active.phoneId || previous.direction !== "out") throw new CheckoutError("Message claim conflict.", 409);
      return { message: previous, send: false };
    }
    const [order] = await tx.select().from(orders).where(eq(orders.id, input.orderId)).for("update");
    if (!order || order.paymentMethod !== "cod") throw new CheckoutError("COD order not found.", 404);
    if (order.fulfillmentStatus !== "shipped" || !["cash_due", "paid"].includes(order.status)) throw new CheckoutError("Dispatch updates are available only for shipped orders.", 409);
    if (inboxPhone(order.phone) !== phone || order.trackingNumber !== input.tracking) throw new CheckoutError("Order details changed. Refresh and review the update again.", 409);
    const [consent] = await tx.select({ id: codRequests.id }).from(codRequests).innerJoin(codWhatsApp, eq(codWhatsApp.requestId, codRequests.id))
      .where(and(eq(codRequests.orderId, order.id), eq(codRequests.phone, phone), eq(codWhatsApp.phoneNumberId, active.phoneId),
        eq(codWhatsApp.consentVersion, "cod-confirmation-2026-12-02"))).limit(1);
    if (!consent) throw new CheckoutError("This order has no recorded WhatsApp consent for order updates.", 409);
    if (!await consumeRequestLimit(tx, `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`, 50, 86400)) throw new CheckoutError("Daily WhatsApp message limit reached.", 429);
    const [message] = await tx.insert(whatsAppMessages).values({ id, phoneNumberId: active.phoneId, phone,
      direction: "out", kind: "dispatch_update", state: "sending", body: dispatchText(order.id, courier, order.trackingNumber!), occurredAt: new Date() }).returning();
    return { message, send: true };
  });
  if (!claim.send) return claim.message;
  return dispatchInboxMessage(db, active, claim.message, { name: DISPATCH_TEMPLATE_NAME, language: { code: DISPATCH_TEMPLATE_LANGUAGE },
    components: [{ type: "body", parameters: [String(input.orderId), courier, input.tracking].map(text => ({ type: "text", text })) }] });
}
