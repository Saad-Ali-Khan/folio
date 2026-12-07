import { requestIsAdmin, sameOrigin } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { CheckoutError } from "@/lib/order-service";
import { dispatchUpdateState, sendDispatchUpdate } from "@/lib/whatsapp-dispatch";

const headers = { "Cache-Control": "no-store" };
const json = (data: unknown, status = 200) => Response.json(data, { status, headers });
const validId = (id: number) => Number.isSafeInteger(id) && id > 0 && id <= 2147483647;
const failure = (error: unknown) => error instanceof CheckoutError ? json({ error: error.message }, error.status) :
  json({ error: "Could not check the dispatch update. Refresh its status before sending again." }, 503);
export async function GET(request: Request) {
  if (!requestIsAdmin(request)) return json({ error: "Unlock inventory to view dispatch updates." }, 401);
  const id = Number(new URL(request.url).searchParams.get("id"));
  if (!validId(id)) return json({ error: "Invalid order number." }, 400);
  try { return json(await dispatchUpdateState(await getDb(), id)); } catch (error) { return failure(error); }
}
export async function POST(request: Request) {
  if (!sameOrigin(request)) return json({ error: "Invalid request origin." }, 403);
  if (!requestIsAdmin(request)) return json({ error: "Unlock inventory to send an update." }, 401);
  try {
    const reader = request.body?.getReader();
    if (!reader) return json({ error: "Invalid dispatch update." }, 400);
    const chunks: Uint8Array[] = []; let size = 0;
    try {
      for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength;
        if (size > 4096) { await reader.cancel(); return json({ error: "Dispatch update is too large." }, 413); } chunks.push(value); }
    } finally { reader.releaseLock(); }
    const input = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    if (!validId(input?.orderId) || typeof input.courier !== "string" || typeof input.phone !== "string" || typeof input.tracking !== "string") return json({ error: "Invalid dispatch update." }, 400);
    return json({ message: await sendDispatchUpdate(await getDb(), input) });
  } catch (error) { return error instanceof SyntaxError ? json({ error: "Invalid dispatch update." }, 400) : failure(error); }
}
