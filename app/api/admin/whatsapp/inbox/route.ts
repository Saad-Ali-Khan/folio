import { requestIsAdmin, sameOrigin } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { CheckoutError } from "@/lib/order-service";
import { inboxConfig, inboxConversation, inboxConversations, inboxPhone, markInboxMessages, sendInboxReply } from "@/lib/whatsapp-inbox";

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
    const filter = params.get("filter") || "all";
    if (!/^\+?\d{0,15}$/.test(search)) return json({ error: "Search by phone number." }, 400);
    if (!["all", "unread", "needs_reply"].includes(filter)) return json({ error: "Invalid inbox filter." }, 400);
    return json({ enabled: true, conversations: await inboxConversations(await getDb(), config, search, filter) });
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
    if (input?.action === "read" || input?.action === "handled") {
      const config = inboxConfig(), phone = inboxPhone(input.phone);
      if (!config) return json({ error: "WhatsApp inbox is not enabled." }, 503);
      if (!phone || !Array.isArray(input.ids) || input.ids.some((id: unknown) => typeof id !== "string")) return json({ error: "Invalid conversation." }, 400);
      await markInboxMessages(await getDb(), config, phone, input.ids, input.action === "handled");
      return json({ updated: true });
    }
    if (input?.action !== undefined) return json({ error: "Invalid inbox action." }, 400);
    if (typeof input?.id !== "string" || typeof input?.phone !== "string" || typeof input?.body !== "string") return json({ error: "Invalid message." }, 400);
    return json({ message: await sendInboxReply(await getDb(), input) });
  } catch (error) {
    return error instanceof SyntaxError ? json({ error: "Invalid message." }, 400) : failure(error);
  }
}
