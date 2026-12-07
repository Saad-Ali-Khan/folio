import { requestIsAdmin } from "@/lib/admin-auth";
import { getDb } from "@/lib/db";
import { CheckoutError } from "@/lib/order-service";
import { inboxMedia } from "@/lib/whatsapp-media";

const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff", Vary: "Cookie",
  "Content-Security-Policy": "default-src 'none'; sandbox" };

export async function GET(request: Request) {
  if (!requestIsAdmin(request)) return Response.json({ error: "Unlock inventory to view attachments." }, { status: 401, headers });
  try {
    const file = await inboxMedia(await getDb(), new URL(request.url).searchParams.get("id") || "");
    const filename = encodeURIComponent(file.filename).replace(/['()*]/g, character => `%${character.charCodeAt(0).toString(16).toUpperCase()}`);
    return new Response(new Uint8Array(file.bytes), { headers: { ...headers, "Content-Type": file.mime,
      "Content-Length": String(file.bytes.length), "Content-Disposition": `${file.image ? "inline" : "attachment"}; filename*=UTF-8''${filename}` } });
  } catch (error) {
    return Response.json({ error: error instanceof CheckoutError ? error.message : "Could not load this attachment. Refresh and try again." },
      { status: error instanceof CheckoutError ? error.status : 503, headers });
  }
}
