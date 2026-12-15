import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import type { Database } from "../lib/db";
import * as schema from "../lib/db/schema";
import { initiateCodWhatsApp, whatsAppCodConfig } from "../lib/whatsapp-cod";
import { receiveInboxEvent } from "../lib/whatsapp-inbox";
import { queueCodAcknowledgment, deliverCodAcknowledgment } from "../lib/whatsapp-ack";
import { approveCodRequest, cancelCodOrder } from "../lib/cod-order";
import { POST as webhook } from "../app/api/webhooks/whatsapp/route";
import { applyMigrations } from "../lib/db/migrations";
import { takeSnapshot, verifyRestore } from "./backup-lib";

async function main() {
  delete process.env.DATABASE_URL;
  Object.assign(process.env, { WHATSAPP_COD_ENABLED: "true", WHATSAPP_INBOX_ENABLED: "true", WHATSAPP_ACK_ENABLED: "true",
    WHATSAPP_PROVIDER: "meta", WHATSAPP_PHONE_NUMBER_ID: "12345", WHATSAPP_ACCESS_TOKEN: "fake-token",
    WHATSAPP_APP_SECRET: "fake-secret", WHATSAPP_WEBHOOK_VERIFY_TOKEN: "fake-verify", COD_WHATSAPP_NUMBER: "923001234567" });
  const engine = new PGlite(), originalFetch = globalThis.fetch;
  const globals = globalThis as typeof globalThis & { folioDb?: Promise<Database>; folioDbUrl?: string };
  try {
    const db = drizzle(engine, { schema }) as unknown as Database;
    const migrations = readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort().map(name => ({ name, contents: readFileSync(`drizzle/${name}`, "utf8") }));
    await applyMigrations(db, migrations);
    globals.folioDb = Promise.resolve(db); globals.folioDbUrl = undefined;
    const [book] = await db.insert(schema.books).values({ isbn: "ack-fixture", slug: "ack-fixture", title: "Synthetic book", author: "Test", priceCents: 300000, stock: 20, status: "published" }).returning();
    const texts: { body: string; id: string; to: string }[] = [];
    let templates = 0, textAttempts = 0, behavior = "accept";
    globalThis.fetch = async (target, init) => {
      assert.equal(target, "https://graph.facebook.com/v25.0/12345/messages");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fake-token");
      const payload = JSON.parse(String(init?.body));
      if (payload.type === "template") return Response.json({ messages: [{ id: `wamid.template.${++templates}` }] });
      assert.equal(payload.type, "text"); assert.equal(payload.text.preview_url, false); textAttempts++;
      const id = payload.biz_opaque_callback_data.slice("inbox:".length);
      texts.push({ body: payload.text.body, id, to: payload.to });
      if (behavior === "timeout") throw new Error("Synthetic lost response");
      if (behavior === "reject") return Response.json({ error: { code: 131047 } }, { status: 400 });
      if (behavior === "fast") await receiveInboxEvent(db, { entry: [{ changes: [{ field: "messages", value: {
        messaging_product: "whatsapp", metadata: { phone_number_id: "12345" }, statuses: [{ id: `wamid.ack.${textAttempts}`,
          recipient_id: payload.to, status: "read", biz_opaque_callback_data: payload.biz_opaque_callback_data }],
      } }] }] });
      return Response.json({ messages: [{ id: `wamid.ack.${textAttempts}` }] });
    };
    const config = whatsAppCodConfig()!;
    const make = (phone = "+923001234568", item = book.id, total = 325000) => initiateCodWhatsApp(db, config, {
      key: randomUUID(), phone, delivery: { name: "Synthetic buyer", address: { line1: "Synthetic address", line2: "", city: "Karachi", country: "PK" } },
      items: [{ id: item, qty: 1 }], totalCents: total,
    });
    type Claim = Awaited<ReturnType<typeof make>>;
    const event = async (claim: Claim, secondsAgo = 0, sender = claim.request.phone.slice(1)) => {
      const [saved] = await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, claim.request.id));
      return { object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { messaging_product: "whatsapp",
        metadata: { phone_number_id: "12345" }, messages: [{ id: `wamid.confirm.${claim.request.id}.${sender}`, from: sender,
          timestamp: String(Math.floor(Date.now() / 1000) - secondsAgo), type: "button", context: { id: saved.messageId! },
          button: { text: "Confirm order", payload: `folio:confirm:${claim.request.id}` } }],
      } }] }] };
    };
    const receive = async (payload: Awaited<ReturnType<typeof event>>) => {
      const body = JSON.stringify(payload), signature = createHmac("sha256", "fake-secret").update(body).digest("hex");
      const response = await webhook(new Request("http://localhost/api/webhooks/whatsapp", { method: "POST", body, headers: { "x-hub-signature-256": `sha256=${signature}` } }));
      assert.equal(response.status, 200);
    };
    const ack = async (claim: Claim) => {
      const [saved] = await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, claim.request.id));
      return saved.acknowledgmentId ? (await db.select().from(schema.whatsAppMessages).where(eq(schema.whatsAppMessages.id, saved.acknowledgmentId)))[0] : undefined;
    };
    const first = await make(); assert.equal(await ack(first), undefined);
    await receive(await event(first, 0, "923111111111")); assert.equal(textAttempts, 0);
    await receive(await event(first));
    assert.equal(textAttempts, 1); assert.match(texts[0].body, /^Your OldBookShop order #\d+ is confirmed/);
    assert.match(texts[0].body, /Total: Rs 3,250 \(books Rs 3,000 \+ delivery Rs 250\)/);
    assert.equal((await ack(first))?.state, "accepted");
    await Promise.all([receive(await event(first)), receive(await event(first))]); assert.equal(textAttempts, 1);
    const firstBody = (await ack(first))!.body;
    behavior = "fast";
    const second = await make(); await receive(await event(second));
    assert.match(texts[1].body, /added to order #\d+\. Updated combined total: Rs 6,000/);
    assert.match(texts[1].body, /delivery Rs 0/); assert.equal((await ack(second))?.state, "read");
    assert.equal((await db.select().from(schema.orders)).length, 1);
    await receive(await event(first)); assert.equal(textAttempts, 2); assert.equal((await ack(first))!.body, firstBody);
    behavior = "timeout";
    const uncertain = await make("+923001234569"); await receive(await event(uncertain));
    assert.equal((await ack(uncertain))?.state, "unknown");
    const beforeRetry = textAttempts; await receive(await event(uncertain)); assert.equal(textAttempts, beforeRetry);
    behavior = "reject";
    const rejected = await make("+923001234570"); await receive(await event(rejected));
    assert.equal((await ack(rejected))?.state, "failed"); assert.equal((await ack(rejected))?.errorCode, "131047");
    const rejectedAttempts = textAttempts; await receive(await event(rejected)); assert.equal(textAttempts, rejectedAttempts);
    behavior = "accept";
    const old = await make("+923001234571"); await receive(await event(old, 90000));
    assert.equal((await ack(old))?.state, "not_sent"); assert.equal((await ack(old))?.errorCode, "reply_window_closed");
    const changed = await make("+923001234572");
    await db.update(schema.books).set({ priceCents: 300001 }).where(eq(schema.books.id, book.id));
    const beforeFailure = textAttempts; await receive(await event(changed));
    assert.equal(textAttempts, beforeFailure); assert.equal(await ack(changed), undefined);
    assert.equal((await db.select().from(schema.codWhatsApp).where(eq(schema.codWhatsApp.requestId, changed.request.id)))[0].confirmation, "needs_review");
    await db.update(schema.books).set({ priceCents: 300000 }).where(eq(schema.books.id, book.id));
    const budget = await make("+923001234573");
    await db.update(schema.requestLimits).set({ count: 50 }).where(eq(schema.requestLimits.key, `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`));
    await receive(await event(budget)); assert.equal((await ack(budget))?.errorCode, "daily_limit");
    assert.equal(textAttempts, beforeFailure);
    await db.update(schema.requestLimits).set({ count: 0 }).where(eq(schema.requestLimits.key, `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`));
    const queued = await make("+923001234574"), queuedEvent = await event(queued);
    await receiveInboxEvent(db, queuedEvent);
    const queuedOrder = await approveCodRequest(db, queued.request.id, queued.request.phone, (tx, order, added) =>
      queueCodAcknowledgment(tx, queued.request.id, order, added, queuedEvent.entry[0].changes[0].value.messages[0].id));
    assert.equal((await ack(queued))?.state, "queued");
    await cancelCodOrder(db, queuedOrder.id);
    await deliverCodAcknowledgment(db, queued.request.id);
    assert.equal((await ack(queued))?.errorCode, "order_closed"); assert.equal(textAttempts, beforeFailure);
    const rollback = await make("+923001234577");
    const stockBeforeHook = (await db.select().from(schema.books).where(eq(schema.books.id, book.id)))[0].stock;
    await assert.rejects(() => approveCodRequest(db, rollback.request.id, rollback.request.phone, (tx, order, added) =>
      queueCodAcknowledgment(tx, rollback.request.id, order, added, "missing-inbox-context")), /context pending/);
    assert.equal((await db.select().from(schema.books).where(eq(schema.books.id, book.id)))[0].stock, stockBeforeHook);
    assert.equal((await db.select().from(schema.codRequests).where(eq(schema.codRequests.id, rollback.request.id)))[0].orderId, null);
    assert.equal(await ack(rollback), undefined, "failed hook rolls back order, reservation and acknowledgment together");
    const resumed = await make("+923001234578"), resumedEvent = await event(resumed);
    await receiveInboxEvent(db, resumedEvent);
    await approveCodRequest(db, resumed.request.id, resumed.request.phone, (tx, order, added) =>
      queueCodAcknowledgment(tx, resumed.request.id, order, added, resumedEvent.entry[0].changes[0].value.messages[0].id));
    const resumedId = (await ack(resumed))!.id, beforeResume = textAttempts;
    await receive(resumedEvent); await receive(resumedEvent);
    assert.equal(textAttempts, beforeResume + 1); assert.equal((await ack(resumed))!.id, resumedId, "callback retry resumes a durable queued acknowledgment once");
    const [fractionBook] = await db.insert(schema.books).values({ isbn: "ack-fraction", slug: "ack-fraction", title: "Fraction test", author: "Test", priceCents: 100025, stock: 2, status: "published" }).returning();
    const fraction = await make("+923001234575", fractionBook.id, 125025); await receive(await event(fraction));
    assert.match((await ack(fraction))!.body, /Total: Rs 1,250\.25/);
    process.env.WHATSAPP_ACK_ENABLED = "false";
    const off = await make("+923001234576"), offCount = textAttempts;
    await receive(await event(off)); assert.equal(textAttempts, offCount); assert.equal(await ack(off), undefined);
    const snapshot = await takeSnapshot(db, migrations);
    assert(snapshot.tables.find(table => table.name === "cod_whatsapp")!.rows.some(row => row.acknowledgment_id));
    await verifyRestore(snapshot);
    console.log("PASS atomic order acknowledgment, exact order/combined totals, free delivery, fractional PKR and replay/concurrent deduplication");
    console.log("PASS failed confirmation sends no success message; ambiguous/rejected/expired/budget/cancelled acknowledgments do not resend; fast callback preserves status");
    console.log("PASS independent acknowledgment switch, complete acknowledgment/FK restore, unchanged confirmation flow and fully isolated fake sends");
  } finally { globalThis.fetch = originalFetch; globals.folioDb = undefined; globals.folioDbUrl = undefined; await engine.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
