import { createHash } from "node:crypto";
import { and, eq } from "drizzle-orm";
import type { Database } from "./db";
import { whatsAppMessages } from "./db/schema";
import { CheckoutError } from "./order-service";
import { inboxConfig } from "./whatsapp-inbox";

const documents = new Set(["application/pdf", "text/plain", "text/csv", "application/msword", "application/vnd.ms-excel",
  "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", "application/vnd.openxmlformats-officedocument.presentationml.presentation"]);
const unavailable = () => new CheckoutError("This attachment is unavailable from WhatsApp. Ask the customer to send it again.", 410);

async function bounded(response: Response, limit: number) {
  const declared = response.headers.get("content-length");
  if (declared && (!/^\d+$/.test(declared) || Number(declared) > limit)) { await response.body?.cancel(); throw new CheckoutError("This attachment exceeds the inbox size limit.", 413); }
  const reader = response.body?.getReader();
  if (!reader) throw unavailable();
  let size = 0;
  const chunks: Uint8Array[] = [];
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) { await reader.cancel(); throw new CheckoutError("This attachment exceeds the inbox size limit.", 413); }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  return Buffer.concat(chunks);
}

// Only message IDs from the authenticated inbox are accepted. Never accept a client URL or media ID.
export async function inboxMedia(db: Database, id: string) {
  const config = inboxConfig();
  if (!config) throw new CheckoutError("WhatsApp inbox is not enabled.", 503);
  if (!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(id)) throw new CheckoutError("Invalid attachment.", 400);
  const [message] = await db.select().from(whatsAppMessages).where(and(eq(whatsAppMessages.id, id),
    eq(whatsAppMessages.phoneNumberId, config.phoneId), eq(whatsAppMessages.direction, "in")));
  const media = message?.media;
  if (!media || !["image", "document"].includes(message.kind) || !/^\d{1,64}$/.test(media.id)) throw new CheckoutError("Attachment not found.", 404);
  const image = message.kind === "image";
  if (image ? !["image/jpeg", "image/png"].includes(media.mime) : !documents.has(media.mime)) {
    throw new CheckoutError("This file type cannot be opened in the inbox. Ask for a JPEG, PNG, PDF or office document.", 415);
  }
  const limit = image ? 5 * 1024 * 1024 : 10 * 1024 * 1024;
  const signal = AbortSignal.timeout(15_000);
  // Workers at our compatibility date reject redirect:"error" before fetching.
  // Manual mode returns redirects without following them; the !ok checks below reject all 3xx.
  const options = { headers: { Authorization: `Bearer ${config.token}` }, redirect: "manual" as const, cache: "no-store" as const, signal };
  const info = await fetch(`https://graph.facebook.com/v25.0/${media.id}?phone_number_id=${config.phoneId}`, options);
  if (!info.ok) { await info.body?.cancel(); throw unavailable(); }
  const metadata = JSON.parse((await bounded(info, 16_384)).toString("utf8"));
  const size = Number(metadata.file_size);
  if (metadata.id !== media.id || metadata.mime_type !== media.mime || !Number.isSafeInteger(size) || size <= 0) throw unavailable();
  if (size > limit) throw new CheckoutError("This attachment exceeds the inbox size limit (photos 5 MB; documents 10 MB).", 413);
  const url = new URL(metadata.url);
  // Do not forward the bearer token to arbitrary hosts or follow redirects.
  if (url.protocol !== "https:" || url.hostname !== "lookaside.fbsbx.com" || url.port || url.username || url.password ||
      !url.pathname.startsWith("/whatsapp_business/")) throw unavailable();
  const response = await fetch(url.toString(), options);
  if (!response.ok) { await response.body?.cancel(); throw unavailable(); }
  const bytes = await bounded(response, limit);
  const digest = createHash("sha256").update(bytes).digest();
  const matches = (hash: unknown) => typeof hash === "string" &&
    (hash.toLowerCase() === digest.toString("hex") || hash === digest.toString("base64"));
  if (bytes.length !== size || !matches(media.sha256) || !matches(metadata.sha256)) throw unavailable();
  if (image && (media.mime === "image/png" ? bytes.subarray(0, 8).toString("hex") !== "89504e470d0a1a0a" :
    bytes.subarray(0, 3).toString("hex") !== "ffd8ff")) throw unavailable();
  const filename = (media.filename || (image ? `photo.${media.mime === "image/png" ? "png" : "jpg"}` : "document"))
    .replace(/[\u0000-\u001f\u007f-\u009f/\\\u202a-\u202e\u2066-\u2069]/g, "_").slice(0, 180);
  return { bytes, mime: image ? media.mime : "application/octet-stream", image, filename };
}
