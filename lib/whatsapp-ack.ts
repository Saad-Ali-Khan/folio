import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Database } from "./db";
import { codRequests, codWhatsApp, orders, whatsAppMessages, type Order } from "./db/schema";
import { inboxConfig, sendQueuedAcknowledgment } from "./whatsapp-inbox";

export function acknowledgmentEnabled() {
  return process.env.WHATSAPP_ACK_ENABLED === "true" && process.env.WHATSAPP_INBOX_ENABLED === "true" &&
    (process.env.WHATSAPP_PROVIDER || "meta") === "meta";
}
const money = (amount: number) => `Rs ${(amount / 100).toLocaleString("en-PK", {
  minimumFractionDigits: amount % 100 === 0 ? 0 : 2, maximumFractionDigits: 2,
})}`;

// Runs inside approval's stock/order transaction. Snapshot the exact total there,
// so subsequent order amendments cannot change this request's acknowledgment.
export async function queueCodAcknowledgment(db: Database, reference: string, order: Order, added: boolean, incomingId: string) {
  if (!acknowledgmentEnabled()) return;
  const config = inboxConfig();
  if (!config || !order.phone) return;
  const [incoming] = await db.select({ id: whatsAppMessages.id }).from(whatsAppMessages).where(and(
    eq(whatsAppMessages.providerId, incomingId), eq(whatsAppMessages.phoneNumberId, config.phoneId),
    eq(whatsAppMessages.phone, order.phone), eq(whatsAppMessages.direction, "in"),
  ));
  if (!incoming) throw new Error("Confirmation inbox context pending");
  const id = randomUUID();
  const body = added
    ? `Your books have been added to order #${order.id}. Updated combined total: ${money(order.totalCents)} (books ${money(order.subtotalCents)} + delivery ${money(order.shippingCents)}). Pay on delivery.`
    : `Your OldBookShop order #${order.id} is confirmed. Total: ${money(order.totalCents)} (books ${money(order.subtotalCents)} + delivery ${money(order.shippingCents)}). Pay on delivery.`;
  await db.insert(whatsAppMessages).values({ id, phoneNumberId: config.phoneId, phone: order.phone,
    direction: "out", kind: "cod_ack", body, state: "queued", replyTo: [incoming.id], occurredAt: new Date() });
  await db.update(codWhatsApp).set({ acknowledgmentId: id }).where(eq(codWhatsApp.requestId, reference));
}

export async function deliverCodAcknowledgment(db: Database, reference: string) {
  if (!acknowledgmentEnabled()) return;
  const [request] = await db.select({ id: codWhatsApp.acknowledgmentId, status: orders.status, fulfillment: orders.fulfillmentStatus })
    .from(codWhatsApp).innerJoin(codRequests, eq(codRequests.id, codWhatsApp.requestId))
    .innerJoin(orders, eq(orders.id, codRequests.orderId)).where(eq(codWhatsApp.requestId, reference));
  if (!request?.id) return;
  if (request.status === "void" || ["cancelled", "returned"].includes(request.fulfillment)) {
    await db.update(whatsAppMessages).set({ state: "not_sent", errorCode: "order_closed" }).where(and(
      eq(whatsAppMessages.id, request.id), eq(whatsAppMessages.state, "queued"),
    ));
    return;
  }
  await sendQueuedAcknowledgment(db, request.id);
}
