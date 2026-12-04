import { createHmac, timingSafeEqual } from "node:crypto";
import { codWhatsAppNumber, pakistaniMobile } from "./cod-order";
import { processCodWhatsAppEvent } from "./whatsapp-cod";
import type { Database } from "./db";

export function validYCloudSignature(body: Buffer, header: string | null, secret: string, now = Date.now()) {
  if (!header || header.length > 1024 || !secret) return false;
  const parts = header.split(",").map(part => part.trim().split("="));
  const times = parts.filter(([key]) => key === "t").map(([, value]) => value);
  if (times.length !== 1 || !/^\d{1,12}$/.test(times[0]) || Math.abs(now / 1000 - Number(times[0])) > 300) return false;
  const expected = createHmac("sha256", secret).update(`${times[0]}.`).update(body).digest();
  return parts.some(([key, value]) => key === "s" && /^[a-f0-9]{64}$/i.test(value ?? "") &&
    timingSafeEqual(expected, Buffer.from(value, "hex")));
}

type YCloudEvent = { id: string; type: string; apiVersion?: string;
  whatsappMessage?: { from?: unknown; to?: unknown; wamid?: unknown; externalId?: unknown; status?: unknown };
  whatsappInboundMessage?: { from?: unknown; to?: unknown; id?: unknown; wamid?: unknown;
    type?: unknown; button?: { payload?: unknown }; context?: { id?: unknown } };
};

export async function processYCloudEvent(db: Database, event: YCloudEvent) {
  if (process.env.WHATSAPP_PROVIDER !== "ycloud" || process.env.WHATSAPP_COD_ENABLED !== "true") return;
  const sender = codWhatsAppNumber();
  if (!sender) throw new Error("YCloud sender unavailable");
  const phoneId = `ycloud:${sender}`;
  if (event.type === "whatsapp.message.updated") {
    const message = event.whatsappMessage;
    if (pakistaniMobile(message?.from) !== `+${sender}`) return;
    await processCodWhatsAppEvent(db, { entry: [{ changes: [{ field: "messages", value: {
      messaging_product: "whatsapp", metadata: { phone_number_id: phoneId }, statuses: [{
        id: message?.wamid, recipient_id: message?.to, status: message?.status,
        biz_opaque_callback_data: message?.externalId,
      }],
    } }] }] });
  } else if (event.type === "whatsapp.inbound_message.received") {
    const message = event.whatsappInboundMessage;
    if (pakistaniMobile(message?.to) !== `+${sender}`) return;
    await processCodWhatsAppEvent(db, { entry: [{ changes: [{ field: "messages", value: {
      messaging_product: "whatsapp", metadata: { phone_number_id: phoneId }, messages: [{
        from: message?.from, id: message?.wamid ?? message?.id, type: message?.type,
        button: message?.button, context: message?.context,
      }],
    } }] }] });
  }
}
