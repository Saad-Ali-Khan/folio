import { getDb } from "@/lib/db";
import { processYCloudEvent, validYCloudSignature } from "@/lib/ycloud-webhook";

const headers = { "Cache-Control": "no-store" };
export async function POST(request: Request) {
  const secret = process.env.YCLOUD_WEBHOOK_SECRET;
  if (!secret) return new Response(null, { status: 503, headers });
  const reader = request.body?.getReader();
  if (!reader) return new Response(null, { status: 400, headers });
  const chunks: Uint8Array[] = [];
  let length = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      length += value.byteLength;
      if (length > 1_048_576) { await reader.cancel(); return new Response(null, { status: 413, headers }); }
      chunks.push(value);
    }
  } catch {
    return new Response(null, { status: 400, headers });
  } finally {
    reader.releaseLock();
  }
  const body = Buffer.concat(chunks, length);
  if (!validYCloudSignature(body, request.headers.get("ycloud-signature"), secret)) {
    return new Response(null, { status: 403, headers });
  }
  let event;
  try {
    event = JSON.parse(body.toString("utf8"));
    if (!event || typeof event.id !== "string" || !event.id || event.id.length > 256 ||
        typeof event.type !== "string" || event.type.length > 128 || event.apiVersion !== "v2") {
      return new Response(null, { status: 400, headers });
    }
  } catch {
    return new Response(null, { status: 400, headers });
  }
  try {
    if (process.env.WHATSAPP_COD_ENABLED === "true" && process.env.WHATSAPP_PROVIDER === "ycloud" &&
        ["whatsapp.message.updated", "whatsapp.inbound_message.received"].includes(event.type)) {
      // Acknowledge only after the business transaction commits. Retries are
      // harmless: order approval and delivery updates are independently idempotent.
      await processYCloudEvent(await getDb(), event);
    }
    return Response.json({ received: true }, { headers });
  } catch {
    console.error("YCloud callback processing unavailable");
    return new Response(null, { status: 503, headers });
  }
}
