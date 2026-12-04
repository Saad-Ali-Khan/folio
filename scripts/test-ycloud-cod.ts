import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import type { Database } from "../lib/db";
import * as schema from "../lib/db/schema";
import { whatsAppCodConfig, initiateCodWhatsApp } from "../lib/whatsapp-cod";
import { validYCloudSignature } from "../lib/ycloud-webhook";
import { POST as receive } from "../app/api/webhooks/ycloud/route";

async function main() {
  delete process.env.DATABASE_URL;
  delete process.env.WHATSAPP_ACCESS_TOKEN;
  delete process.env.WHATSAPP_PHONE_NUMBER_ID;
  delete process.env.WHATSAPP_APP_SECRET;
  delete process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN;
  process.env.WHATSAPP_COD_ENABLED = "true";
  process.env.WHATSAPP_PROVIDER = "ycloud";
  process.env.YCLOUD_API_KEY = "fake-ycloud-key";
  process.env.YCLOUD_WEBHOOK_SECRET = "fake-ycloud-signing-secret";
  process.env.COD_WHATSAPP_NUMBER = "923001234567";
  process.env.WHATSAPP_COD_TEMPLATE = "folio_cod_confirm";
  process.env.WHATSAPP_COD_LANGUAGE = "en";
  const engine = new PGlite();
  const globals = globalThis as typeof globalThis & { folioDb?: Promise<Database>; folioDbUrl?: string };
  const fetchOriginal = globalThis.fetch;
  const secret = process.env.YCLOUD_WEBHOOK_SECRET;
  const signature = (body: string, timestamp = Math.floor(Date.now() / 1000)) =>
    `t=${timestamp},s=${createHmac("sha256", secret).update(`${timestamp}.${body}`).digest("hex")}`;
  const webhook = (event: unknown, signed = true) => {
    const body = JSON.stringify(event);
    return receive(new Request("http://localhost:3000/api/webhooks/ycloud", {
      method: "POST", headers: signed ? { "ycloud-signature": signature(body) } : {}, body,
    }));
  };
  try {
    for (const name of readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort()) await engine.exec(readFileSync(`drizzle/${name}`, "utf8"));
    const db = drizzle(engine, { schema }) as unknown as Database;
    globals.folioDb = Promise.resolve(db); globals.folioDbUrl = undefined;
    const [book] = await db.insert(schema.books).values({ isbn: "ycloud-fixture", slug: "ycloud-fixture", title: "Synthetic book",
      author: "Test author", stock: 8, priceCents: 100000, status: "published" }).returning();
    let sends = 0;
    let wamid: string | undefined = "wamid.ycloud-first";
    globalThis.fetch = async (url, init) => {
      sends++;
      assert.equal(String(url), "https://api.ycloud.com/v2/whatsapp/messages/sendDirectly");
      const headers = new Headers(init?.headers);
      assert.equal(headers.get("x-api-key"), "fake-ycloud-key"); assert.equal(headers.get("authorization"), null);
      const payload = JSON.parse(String(init?.body));
      assert.equal(payload.from, "+923001234567"); assert.equal(payload.to, "+923001234568");
      assert.equal(payload.type, "template"); assert.equal(payload.messaging_product, undefined);
      assert.equal(payload.template.components[1].parameters[0].payload, `folio:confirm:${payload.externalId}`);
      return Response.json({ id: `provider-id-${sends}`, status: "accepted", ...(wamid ? { wamid } : {}) });
    };
    const config = whatsAppCodConfig()!;
    assert.equal(config.phoneId, "ycloud:923001234567");
    const input = { key: randomUUID(), phone: "+923001234568", items: [{ id: book.id, qty: 1 }], totalCents: 125000,
      delivery: { name: "Synthetic buyer", address: { line1: "Synthetic address 123", line2: "", city: "Karachi", country: "PK" as const } } };
    const started = await initiateCodWhatsApp(db, config, input);
    assert.equal(started.state, "accepted");
    await initiateCodWhatsApp(db, config, input); assert.equal(sends, 1);
    const reply = (reference = started.request.id, context = "wamid.ycloud-first", overrides = {}) => ({
      id: "evt_test", type: "whatsapp.inbound_message.received", apiVersion: "v2",
      whatsappInboundMessage: { from: input.phone, to: "+923001234567", wamid: "wamid.reply", type: "button",
        button: { payload: `folio:confirm:${reference}` }, context: { id: context }, ...overrides },
    });
    assert.equal((await webhook(reply(), false)).status, 403);
    assert.equal((await webhook(reply(undefined, undefined, { from: "+923111234567" }))).status, 200);
    assert.equal((await webhook(reply(undefined, undefined, { to: "+923111234567" }))).status, 200);
    assert.equal((await webhook(reply(undefined, "provider-id-1"))).status, 200);
    assert.equal((await db.select().from(schema.orders)).length, 0);
    assert.equal((await webhook(reply())).status, 200); assert.equal((await webhook(reply())).status, 200);
    assert.equal((await db.select().from(schema.books))[0].stock, 7);
    assert.equal((await db.select().from(schema.orders)).length, 1);
    console.log("PASS YCloud template/authentication, sender scoping, WhatsApp context and confirmation replay");

    wamid = undefined;
    const early = await initiateCodWhatsApp(db, config, { ...input, key: randomUUID() });
    assert.equal(early.state, "accepted");
    assert.equal((await webhook(reply(early.request.id, "wamid.ycloud-later"))).status, 503, "fast reply must be retried until outbound context is stored");
    const status = (state: string, from = "+923001234567") => ({ id: "evt_status", apiVersion: "v2", type: "whatsapp.message.updated",
      whatsappMessage: { id: "provider-id-2", wamid: "wamid.ycloud-later", from, to: input.phone,
        externalId: early.request.id, status: state } });
    assert.equal((await webhook(status("delivered", "+923111234567"))).status, 200);
    const message = async () => (await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, early.request.id)))[0];
    assert.equal((await message()).messageId, null);
    assert.equal((await webhook(status("sent"))).status, 200);
    assert.equal((await webhook(status("failed"))).status, 200); assert.equal((await message()).state, "failed");
    assert.equal((await webhook(status("delivered"))).status, 200); assert.equal((await message()).state, "delivered");
    assert.equal((await webhook(status("sent"))).status, 200); assert.equal((await message()).state, "delivered");
    assert.equal((await webhook(reply(early.request.id, "wamid.ycloud-later"))).status, 200);
    assert.equal((await db.select().from(schema.books))[0].stock, 6);
    assert.equal((await db.select().from(schema.orders)).length, 1, "repeat request uses existing compatible unshipped COD order");
    console.log("PASS provider IDs never used as WhatsApp context, early reply recovery, status ordering and existing-order stock protection");

    const body = JSON.stringify(reply());
    assert(validYCloudSignature(Buffer.from(body), signature(body), secret));
    assert(!validYCloudSignature(Buffer.from(body + " "), signature(body), secret));
    assert(!validYCloudSignature(Buffer.from(body), signature(body, Math.floor(Date.now() / 1000) - 301), secret));
    assert(!validYCloudSignature(Buffer.from(body), signature(body, Math.floor(Date.now() / 1000) + 400), secret));
    assert(!validYCloudSignature(Buffer.from(body), signature(body) + ",t=123", secret));
    assert(!validYCloudSignature(Buffer.from(body), "t=123,s=bad", secret));
    assert.equal((await webhook({ id: "event", type: "whatever", apiVersion: "v1" })).status, 400);
    assert.equal((await webhook({ id: "event", type: "contact.created", apiVersion: "v2" })).status, 200);
    const large = "x".repeat(1_048_577);
    assert.equal((await receive(new Request("http://localhost/api/webhooks/ycloud", { method: "POST", body: large }))).status, 413);
    delete process.env.YCLOUD_WEBHOOK_SECRET;
    assert.throws(whatsAppCodConfig, /unavailable/);
    assert.equal((await webhook(reply())).status, 503);
    console.log("PASS raw-body signature, timestamp/replay bounds, malformed/unsupported payloads, size limit and missing-secret rejection");
  } finally {
    globalThis.fetch = fetchOriginal; delete globals.folioDb; delete globals.folioDbUrl;
    await engine.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
