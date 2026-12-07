import assert from "node:assert/strict";
import { createHash, createHmac } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import type { Database } from "../lib/db";
import * as schema from "../lib/db/schema";
import { ADMIN_COOKIE, issueSession } from "../lib/admin-auth";
import { POST as webhook } from "../app/api/webhooks/whatsapp/route";
import { GET } from "../app/api/admin/whatsapp/inbox/media/route";

async function main() {
  delete process.env.DATABASE_URL;
  Object.assign(process.env, { WHATSAPP_INBOX_ENABLED: "true", WHATSAPP_COD_ENABLED: "false", WHATSAPP_PROVIDER: "meta",
    WHATSAPP_PHONE_NUMBER_ID: "12345", WHATSAPP_ACCESS_TOKEN: "fake-token", WHATSAPP_APP_SECRET: "fake-secret",
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: "fake-verify", ADMIN_PIN: "fake-pin", ADMIN_SESSION_SECRET: "fake-admin-secret" });
  const client = new PGlite(), originalFetch = globalThis.fetch;
  const globals = globalThis as typeof globalThis & { folioDb?: Promise<Database>; folioDbUrl?: string };
  try {
    for (const name of readdirSync("drizzle").filter(n => n.endsWith(".sql")).sort()) await client.exec(readFileSync(`drizzle/${name}`, "utf8"));
    const db = drizzle(client, { schema }) as unknown as Database;
    globals.folioDb = Promise.resolve(db); globals.folioDbUrl = undefined;
    const bytes = Buffer.from("89504e470d0a1a0a00000000", "hex"), sha256 = createHash("sha256").update(bytes).digest("base64");
    const payload = { object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: {
      messaging_product: "whatsapp", metadata: { phone_number_id: "12345" }, messages: [{ id: "wamid.photo", from: "923001234567",
        timestamp: String(Math.floor(Date.now() / 1000)), type: "image", image: { id: "67890", mime_type: "image/png", sha256, caption: "A payment photo" } }],
    } }] }] };
    const receive = async (valid = true) => {
      const body = JSON.stringify(payload);
      const signature = createHmac("sha256", "fake-secret").update(body).digest("hex");
      return webhook(new Request("http://localhost/api/webhooks/whatsapp", { method: "POST", body,
        headers: { "x-hub-signature-256": `sha256=${valid ? signature : "0".repeat(64)}` } }));
    };
    let fetches = 0;
    globalThis.fetch = async () => { fetches++; throw Error("Webhook must not download files"); };
    assert.equal((await receive(false)).status, 403);
    assert.equal((await db.select().from(schema.whatsAppMessages)).length, 0);
    assert.equal((await receive()).status, 200);
    const [row] = await db.select().from(schema.whatsAppMessages);
    assert.equal(row.kind, "image"); assert.equal(row.body, "A payment photo"); assert.equal(row.media?.id, "67890");
    await db.update(schema.whatsAppMessages).set({ readAt: new Date(), handledAt: new Date() }).where(eq(schema.whatsAppMessages.id, row.id));
    await receive();
    assert.equal((await db.select().from(schema.whatsAppMessages)).length, 1);
    assert.ok((await db.select().from(schema.whatsAppMessages))[0].handledAt);
    assert.equal(fetches, 0, "callback only stores signed metadata");
    const documentEvent = { ...payload, entry: [{ changes: [{ field: "messages", value: {
      messaging_product: "whatsapp", metadata: { phone_number_id: "12345" }, messages: [{ id: "wamid.document", from: "923001234567",
        timestamp: String(Math.floor(Date.now() / 1000)), type: "document", document: { id: "67891", mime_type: "application/pdf", sha256, filename: "receipt.pdf", caption: "Receipt" } }],
    } }] }] };
    const documentBody = JSON.stringify(documentEvent);
    assert.equal((await webhook(new Request("http://localhost/api/webhooks/whatsapp", { method: "POST", body: documentBody,
      headers: { "x-hub-signature-256": `sha256=${createHmac("sha256", "fake-secret").update(documentBody).digest("hex")}` } }))).status, 200);
    const [receivedDocument] = await db.select().from(schema.whatsAppMessages).where(eq(schema.whatsAppMessages.providerId, "wamid.document"));
    assert.equal(receivedDocument.kind, "document"); assert.equal(receivedDocument.body, "Receipt"); assert.equal(receivedDocument.media?.filename, "receipt.pdf");
    assert.equal(fetches, 0);
    const base = "http://localhost/api/admin/whatsapp/inbox/media", cookie = `${ADMIN_COOKIE}=${issueSession()}`;
    const get = (id = row.id, authenticated = true) => GET(new Request(`${base}?id=${id}`, { headers: authenticated ? { cookie } : {} }));
    assert.equal((await get(row.id, false)).status, 401);
    assert.equal((await get("../../123")).status, 400);
    assert.equal(fetches, 0);
    let metadata = { id: "67890", mime_type: "image/png", sha256, file_size: bytes.length,
      url: "https://lookaside.fbsbx.com/whatsapp_business/attachments/?signed=fake" };
    let binary = bytes;
    globalThis.fetch = async (target, init) => {
      fetches++;
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fake-token");
      assert.equal(init?.redirect, "manual"); assert.equal(init?.cache, "no-store");
      if (String(target).startsWith("https://graph.facebook.com/")) {
        assert.equal(String(target), "https://graph.facebook.com/v25.0/67890?phone_number_id=12345");
        return Response.json(metadata);
      }
      assert.equal(String(target), metadata.url);
      return new Response(binary);
    };
    const success = await get();
    assert.equal(success.status, 200); assert.equal(success.headers.get("content-type"), "image/png");
    assert.equal(success.headers.get("cache-control"), "private, no-store");
    assert.equal(success.headers.get("x-content-type-options"), "nosniff");
    assert.deepEqual(Buffer.from(await success.arrayBuffer()), bytes);
    const beforeScope = fetches;
    await db.update(schema.whatsAppMessages).set({ phoneNumberId: "999" }).where(eq(schema.whatsAppMessages.id, row.id));
    assert.equal((await get()).status, 404); assert.equal(fetches, beforeScope);
    await db.update(schema.whatsAppMessages).set({ phoneNumberId: "12345", direction: "out" }).where(eq(schema.whatsAppMessages.id, row.id));
    assert.equal((await get()).status, 404); assert.equal(fetches, beforeScope);
    await db.update(schema.whatsAppMessages).set({ direction: "in" }).where(eq(schema.whatsAppMessages.id, row.id));
    for (const url of ["https://attacker.example/whatsapp_business/", "https://lookaside.fbsbx.com.attacker.example/whatsapp_business/",
      "http://lookaside.fbsbx.com/whatsapp_business/", "https://lookaside.fbsbx.com:444/whatsapp_business/", "https://user@lookaside.fbsbx.com/whatsapp_business/",
      "https://lookaside.fbsbx.com/unrelated/"]) {
      metadata = { ...metadata, url };
      const before: number = fetches;
      assert.equal((await get()).status, 410); assert.equal(fetches, before + 1, "unsafe URL never receives token");
    }
    metadata.url = "https://lookaside.fbsbx.com/whatsapp_business/attachments/?signed=fake";
    metadata.file_size = 5 * 1024 * 1024 + 1;
    assert.equal((await get()).status, 413);
    metadata.file_size = bytes.length;
    metadata.sha256 = "0".repeat(64);
    assert.equal((await get()).status, 410);
    metadata.sha256 = sha256;
    binary = Buffer.from("incorrect");
    assert.equal((await get()).status, 410);
    binary = Buffer.alloc(5 * 1024 * 1024 + 1);
    assert.equal((await get()).status, 413, "stream bounded even without Content-Length");
    binary = bytes;
    const doc = Buffer.from("%PDF-1.7\nexample"), hash = createHash("sha256").update(doc).digest("hex");
    await db.update(schema.whatsAppMessages).set({ kind: "document", media: { id: "67890", mime: "application/pdf", sha256: hash,
      filename: "../receipt\r\n.pdf" } }).where(eq(schema.whatsAppMessages.id, row.id));
    metadata = { ...metadata, mime_type: "application/pdf", sha256: hash, file_size: doc.length }; binary = doc;
    const document = await get();
    assert.equal(document.status, 200); assert.equal(document.headers.get("content-type"), "application/octet-stream");
    assert.match(document.headers.get("content-disposition")!, /^attachment;/);
    assert.ok(!document.headers.get("content-disposition")!.includes("\r"));
    await db.update(schema.whatsAppMessages).set({ media: { id: "67890", mime: "text/html", sha256: hash, filename: "receipt.html" } }).where(eq(schema.whatsAppMessages.id, row.id));
    assert.equal((await get()).status, 415);
    process.env.WHATSAPP_INBOX_ENABLED = "false";
    assert.equal((await get()).status, 503);
    process.env.WHATSAPP_INBOX_ENABLED = "true";
    await db.update(schema.whatsAppMessages).set({ kind: "image", media: row.media }).where(eq(schema.whatsAppMessages.id, row.id));
    globalThis.fetch = async () => new Response(null, { status: 404 });
    assert.equal((await get()).status, 410);
    globalThis.fetch = async () => { throw Error("fake-token must not leak"); };
    const failed = await get();
    assert.equal(failed.status, 503); assert.ok(!(await failed.text()).includes("fake-token"));
    for (const redirectStatus of [301, 302, 303, 307, 308]) {
      let calls = 0;
      globalThis.fetch = async (_target, init) => {
        calls++; assert.equal(init?.redirect, "manual");
        return new Response(null, { status: redirectStatus, headers: { Location: "https://attacker.example/" } });
      };
      assert.equal((await get()).status, 410); assert.equal(calls, 1, "metadata redirect is rejected without a follow-up");
      calls = 0;
      globalThis.fetch = async (_target, init) => {
        calls++; assert.equal(init?.redirect, "manual");
        return calls === 1 ? Response.json({ ...metadata, mime_type: "image/png", sha256, file_size: bytes.length }) :
          new Response(null, { status: redirectStatus, headers: { Location: "https://attacker.example/" } });
      };
      assert.equal((await get()).status, 410); assert.equal(calls, 2, "download redirect never forwards the token");
    }
    console.log("PASS isolated WhatsApp media: signed metadata, replay, admin/shop scope, safe hosts, redirect policy, bounded streams, checksums, private previews and forced document downloads. No real API calls.");
  } finally { globalThis.fetch = originalFetch; delete globals.folioDb; delete globals.folioDbUrl; await client.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
