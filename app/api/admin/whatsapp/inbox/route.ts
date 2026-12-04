import { requestIsAdmin, sameOrigin } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { CheckoutError } from "@/lib/order-service";
import { inboxConfig, inboxConversation, inboxConversations, inboxPhone, sendInboxReply } from "@/lib/whatsapp-inbox";

const headers = { "Cache-Control": "no-store" };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers });
function failure(error: unknown) {
  return error instanceof CheckoutError ? json({ error: error.message }, error.status)
    : json({ error: "Could not access WhatsApp. Refresh before trying another message." }, 503);
}
export async function GET(request: Request) {
  if (!requestIsAdmin(request)) return json({ error: "Unlock inventory to view messages." }, 401);
  try {
    const config = inboxConfig();
    if (!config) return json({ enabled: false });
    const params = new URL(request.url).searchParams;
    if (params.has("phone")) {
      const phone = inboxPhone(params.get("phone"));
      const before = params.get("before") || undefined;
      if (!phone || before && !/^[a-f0-9-]{36}$/i.test(before)) return json({ error: "Invalid conversation." }, 400);
      return json({ enabled: true, phone, ...await inboxConversation(await getDb(), config, phone, before) });
    }
    const search = params.get("search") || "";
    if (!/^\+?\d{0,15}$/.test(search)) return json({ error: "Search by phone number." }, 400);
    return json({ enabled: true, conversations: await inboxConversations(await getDb(), config, search) });
  } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  if (!requestIsAdmin(request)) return json({ error: "Unlock inventory to reply." }, 401);
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Enter a message." }, 400);
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > 32_768) { await reader.cancel(); return json({ error: "Message is too large." }, 413); }
        chunks.push(value);
      }
    } finally { reader.releaseLock(); }
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (typeof input?.id !== "string" || typeof input?.phone !== "string" || typeof input?.body !== "string") return json({ error: "Invalid message." }, 400);
    return json({ message: await sendInboxReply(await getDb(), input) });
  } catch (error) {
    return error instanceof SyntaxError ? json({ error: "Invalid message." }, 400) : failure(error);
  }
}
