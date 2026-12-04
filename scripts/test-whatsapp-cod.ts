import assert from "node:assert/strict";
import { randomUUID, createHmac } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import type { Database } from "../lib/db";
import * as schema from "../lib/db/schema";
import { POST as checkout } from "../app/api/checkout/route";
import { POST as webhook } from "../app/api/webhooks/whatsapp/route";
import { initiateCodWhatsApp, processCodWhatsAppEvent, whatsAppCodConfig } from "../lib/whatsapp-cod";
import { codRequestStatus } from "../lib/cod-request-status";

async function main() {
  // Never use a configured database or send real WhatsApp messages.
  delete process.env.DATABASE_URL;
  process.env.WHATSAPP_COD_ENABLED = "true";
  process.env.WHATSAPP_PROVIDER = "meta";
  process.env.WHATSAPP_ACCESS_TOKEN = "fake-live-token";
  process.env.WHATSAPP_PHONE_NUMBER_ID = "123456789";
  process.env.WHATSAPP_COD_TEMPLATE = "folio_cod_confirm";
  process.env.WHATSAPP_COD_LANGUAGE = "en";
  process.env.WHATSAPP_APP_SECRET = "fake-app-secret";
  process.env.WHATSAPP_WEBHOOK_VERIFY_TOKEN = "fake-verification-token";
  process.env.ADMIN_SESSION_SECRET = "fake-session-secret";
  process.env.COD_WHATSAPP_NUMBER = "923001234567";
  const client = new PGlite();
  const originalFetch = globalThis.fetch;
  const globals = globalThis as typeof globalThis & { folioDb?: Promise<Database>; folioDbUrl?: string };
  try {
    for (const name of readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort()) {
      await client.exec(readFileSync(`drizzle/${name}`, "utf8"));
    }
    const db = drizzle(client, { schema }) as unknown as Database;
    globals.folioDb = Promise.resolve(db); globals.folioDbUrl = undefined;
    const [book] = await db.insert(schema.books).values({ isbn: "whatsapp-fixture", slug: "whatsapp-fixture",
      title: "Synthetic book", author: "Test author", stock: 8, status: "published", priceCents: 100000 }).returning();
    const input = { phone: "+923001234568", name: "Synthetic buyer", line1: "Synthetic address 123", city: "Karachi",
      items: [{ id: book.id, qty: 1 }], totalCents: 125000, whatsappConsent: true, checkoutKey: randomUUID() };
    const submit = (changes = {}) => checkout(new Request("http://localhost:3000/api/checkout", {
      method: "POST", headers: { origin: "http://localhost:3000", "content-type": "application/json" },
      body: JSON.stringify({ ...input, ...changes }),
    }));
    let sends = 0;
    globalThis.fetch = async (url, init) => {
      sends++;
      assert.equal(String(url), "https://graph.facebook.com/v25.0/123456789/messages");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fake-live-token");
      const payload = JSON.parse(String(init?.body));
      assert.equal(payload.to, input.phone.slice(1));
      assert.equal(payload.template.name, "folio_cod_confirm");
      assert.equal(payload.template.components[0].parameters[1].text, "Rs 1,250");
      assert.equal(payload.template.components[1].parameters[0].payload, `folio:confirm:${payload.biz_opaque_callback_data}`);
      return Response.json({ messages: [{ id: `wamid.synthetic.${sends}` }] });
    };
    assert.equal((await submit({ whatsappConsent: false })).status, 400);
    assert.equal((await db.select().from(schema.codRequests)).length, 0);
    const first = await submit(); assert.equal(first.status, 200);
    const result = await first.json();
    assert.equal(result.whatsappMode, "shop"); assert.equal(result.messageState, "accepted");
    assert.equal(result.whatsappUrl, undefined); assert.match(result.statusToken, /^[a-f0-9]{64}$/);
    assert.equal((await submit()).status, 200); assert.equal(sends, 1, "lost-response retry must not resend");
    assert.equal((await submit({ city: "Lahore" })).status, 409);
    assert.equal((await db.select().from(schema.orders)).length, 0);
    assert.equal((await db.select().from(schema.books))[0].stock, 8);
    const [outgoing] = await db.select().from(schema.codWhatsApp);
    assert.equal(outgoing.consentVersion, "cod-confirmation-2026-12-02"); assert.ok(outgoing.consentAt);
    const event = (overrides: Record<string, unknown> = {}, phoneId = "123456789") => ({
      object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: {
        messaging_product: "whatsapp", metadata: { phone_number_id: phoneId }, messages: [{
          id: "wamid.reply", from: input.phone.slice(1), type: "button", context: { id: outgoing.messageId },
          button: { payload: `folio:confirm:${result.reference}` }, ...overrides,
        }],
      } }] }],
    });
    const receive = async (body: unknown, signed = true) => {
      const text = JSON.stringify(body);
      return webhook(new Request("http://localhost:3000/api/webhooks/whatsapp", { method: "POST", body: text,
        headers: signed ? { "x-hub-signature-256": `sha256=${createHmac("sha256", "fake-app-secret").update(text).digest("hex")}` } : {},
      }));
    };
    assert.equal((await receive(event(), false)).status, 403);
    assert.equal((await receive(event({}, "another-number"))).status, 200);
    assert.equal((await receive(event({ from: "923111234567" }))).status, 200);
    assert.equal((await receive(event({ context: { id: "other-message" } }))).status, 200);
    assert.equal((await db.select().from(schema.orders)).length, 0);
    assert.equal((await receive(event())).status, 200);
    assert.equal((await receive(event())).status, 200);
    assert.equal((await db.select().from(schema.orders)).length, 1);
    assert.equal((await db.select().from(schema.books))[0].stock, 7, "confirmation replay cannot reserve twice");
    assert.equal(await codRequestStatus(db, result.reference), "approved");
    assert.equal((await db.select().from(schema.codWhatsApp))[0].confirmation, "confirmed");
    console.log("PASS shop-initiated template, consent, request retry, signed sender/context checks, order confirmation and stock replay safety");

    const config = whatsAppCodConfig()!;
    const details = { key: randomUUID(), phone: input.phone,
      delivery: { name: input.name, address: { line1: input.line1, line2: "", city: input.city, country: "PK" as const } },
      items: input.items, totalCents: input.totalCents };
    globalThis.fetch = async () => { sends++; throw new TypeError("simulated response loss"); };
    const uncertain = await initiateCodWhatsApp(db, config, details);
    assert.equal(uncertain.state, "unknown"); const count = sends;
    await initiateCodWhatsApp(db, config, details); assert.equal(sends, count);
    const status = (state: string) => ({ entry: [{ changes: [{ field: "messages", value: {
      messaging_product: "whatsapp", metadata: { phone_number_id: config.phoneId }, statuses: [{
        id: "wamid.recovered", status: state, recipient_id: input.phone.slice(1), biz_opaque_callback_data: uncertain.request.id,
      }],
    } }] }] });
    await processCodWhatsAppEvent(db, status("delivered"));
    await processCodWhatsAppEvent(db, status("sent"));
    const [recovered] = await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, uncertain.request.id));
    assert.equal(recovered.state, "delivered"); assert.equal(recovered.messageId, "wamid.recovered");
    await processCodWhatsAppEvent(db, status("failed"));
    assert.equal((await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, uncertain.request.id)))[0].state, "delivered");
    await db.update(schema.codRequests).set({ expiresAt: new Date(0) }).where(eq(schema.codRequests.id, uncertain.request.id));
    await assert.rejects(initiateCodWhatsApp(db, config, details), /expired/);
    const expiredReply = event({ context: { id: "wamid.recovered" }, button: { payload: `folio:confirm:${uncertain.request.id}` } });
    assert.equal((await receive(expiredReply)).status, 200);
    const [expired] = await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, uncertain.request.id));
    assert.equal(expired.confirmation, "needs_review");
    assert.equal((await db.select().from(schema.books))[0].stock, 7);
    console.log("PASS uncertain send never retried, delivery callback recovery, monotonic delivery status, expiry and manual review");

    globalThis.fetch = async () => Response.json({ error: { code: 190 } }, { status: 401 });
    const rejected = await initiateCodWhatsApp(db, config, { ...details, key: randomUUID() });
    assert.equal(rejected.state, "failed");
    const changed = await initiateCodWhatsApp(db, config, { ...details, key: randomUUID() });
    await db.update(schema.books).set({ priceCents: 110000 }).where(eq(schema.books.id, book.id));
    // Give this accepted synthetic request a matching outbound context.
    await db.update(schema.codWhatsApp).set({ messageId: "wamid.price" }).where(eq(schema.codWhatsApp.requestId, changed.request.id));
    assert.equal((await receive(event({ context: { id: "wamid.price" }, button: { payload: `folio:confirm:${changed.request.id}` } }))).status, 200);
    assert.equal((await db.select().from(schema.books))[0].stock, 7);
    assert.equal((await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, changed.request.id)))[0].confirmation, "needs_review");
    await db.update(schema.books).set({ priceCents: 100000 }).where(eq(schema.books.id, book.id));
    globalThis.fetch = async () => { sends++; return Response.json({ messages: [{ id: "wamid.concurrent" }] }); };
    const beforeConcurrent = sends;
    const concurrentInput = { ...details, key: randomUUID() };
    const concurrent = await Promise.all([
      initiateCodWhatsApp(db, config, concurrentInput), initiateCodWhatsApp(db, config, concurrentInput),
    ]);
    assert.equal(concurrent[0].request.id, concurrent[1].request.id);
    assert.equal(sends - beforeConcurrent, 1, "competing checkout requests have only one send claim");
    await db.update(schema.books).set({ stock: 0 }).where(eq(schema.books.id, book.id));
    assert.equal((await receive(event({ context: { id: "wamid.concurrent" }, button: { payload: `folio:confirm:${concurrent[0].request.id}` } }))).status, 200);
    assert.equal((await db.select().from(schema.books))[0].stock, 0);
    assert.equal((await db.select().from(schema.orders)).length, 1);
    assert.equal((await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, concurrent[0].request.id)))[0].confirmation, "needs_review");
    await db.update(schema.requestLimits).set({ count: 50 }).where(eq(schema.requestLimits.key, `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`));
    await assert.rejects(initiateCodWhatsApp(db, config, { ...details, key: randomUUID() }), /busy/);
    delete process.env.WHATSAPP_ACCESS_TOKEN;
    assert.throws(whatsAppCodConfig, /unavailable/);
    process.env.WHATSAPP_COD_ENABLED = "false";
    assert.equal(whatsAppCodConfig(), null);
    console.log("PASS rejected send, competing checkout claim, changed-price and sold-out rollback, global send budget, configuration fail-closed and activation switch");
  } finally {
    globalThis.fetch = originalFetch; delete globals.folioDb; delete globals.folioDbUrl;
    await client.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
