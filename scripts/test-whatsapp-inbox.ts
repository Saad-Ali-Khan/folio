import assert from "node:assert/strict";
import { createHmac, randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import type { Database } from "../lib/db";
import * as schema from "../lib/db/schema";
import { ADMIN_COOKIE, issueSession } from "../lib/admin-auth";
import { GET, POST } from "../app/api/admin/whatsapp/inbox/route";
import { POST as webhook } from "../app/api/webhooks/whatsapp/route";
import { inboxConfig, inboxConversation, inboxConversations, markInboxMessages, receiveInboxEvent, replyWindow, sendInboxReply } from "../lib/whatsapp-inbox";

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
    const config = inboxConfig()!, phone = "+923001234567", url = "http://localhost:3000/api/admin/whatsapp/inbox";
    const cookie = `${ADMIN_COOKIE}=${issueSession()}`, origin = "http://localhost:3000";
    const event = (ageSeconds = 0, id = "wamid.in", phoneId = config.phoneId, from = phone.slice(1)) => ({
      object: "whatsapp_business_account", entry: [{ changes: [{ field: "messages", value: { messaging_product: "whatsapp",
        metadata: { phone_number_id: phoneId }, messages: [{ id, from, timestamp: String(Math.floor(Date.now() / 1000) - ageSeconds), type: "text", text: { body: "Is this available?" } }] } }] }],
    });
    const receive = async (payload: ReturnType<typeof event>, valid = true) => {
      const body = JSON.stringify(payload), signature = createHmac("sha256", process.env.WHATSAPP_APP_SECRET!).update(body).digest("hex");
      return webhook(new Request("http://localhost:3000/api/webhooks/whatsapp", { method: "POST", body,
        headers: { "x-hub-signature-256": `sha256=${valid ? signature : "0".repeat(64)}` } }));
    };
    assert.equal((await GET(new Request(url))).status, 401);
    assert.equal((await POST(new Request(url, { method: "POST", headers: { cookie, origin: "https://other.example" } }))).status, 403);
    assert.equal((await receive(event(), false)).status, 403);
    assert.equal((await receive(event(0, "wrong", "999"))).status, 200);
    assert.equal((await db.select().from(schema.whatsAppMessages)).length, 0);
    assert.equal((await receive(event())).status, 200, "inbox receives with COD automation off");
    await receive(event());
    assert.equal((await db.select().from(schema.whatsAppMessages)).length, 1, "callback replay deduplicated");
    const until = await replyWindow(db, config, phone);
    await receive(event(90000, "older"));
    assert.equal((await replyWindow(db, config, phone))?.getTime(), until?.getTime(), "older callbacks do not reopen the window");
    await receive(event(-1000, "future"));
    assert.equal((await db.select().from(schema.whatsAppMessages)).length, 2, "future timestamp rejected");
    let sends = 0;
    globalThis.fetch = async (target, init) => {
      sends++;
      assert.equal(target, "https://graph.facebook.com/v25.0/12345/messages");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fake-token");
      const payload = JSON.parse(String(init?.body));
      assert.equal(payload.to, phone.slice(1)); assert.equal(payload.type, "text");
      assert.equal(payload.text.preview_url, false);
      return Response.json({ messages: [{ id: `wamid.out.${sends}` }] });
    };
    const input = { id: randomUUID(), phone, body: "Yes, it is available." };
    const submit = (data = input) => POST(new Request(url, { method: "POST", headers: { cookie, origin }, body: JSON.stringify(data) }));
    assert.equal((await submit()).status, 200);
    assert.equal((await submit()).status, 200); assert.equal(sends, 1);
    assert.equal((await submit({ ...input, body: "Changed" })).status, 409);
    const statusEvent = (state: string, recipient = phone.slice(1), id = "wamid.out.1") => ({ entry: [{ changes: [{ field: "messages", value: {
      messaging_product: "whatsapp", metadata: { phone_number_id: config.phoneId }, statuses: [{ id, status: state,
        recipient_id: recipient, biz_opaque_callback_data: `inbox:${input.id}`, errors: [{ code: 131047 }] }],
    } }] }] });
    await receiveInboxEvent(db, statusEvent("read", "923009999999"));
    assert.equal((await db.select().from(schema.whatsAppMessages).where(eq(schema.whatsAppMessages.id, input.id)))[0].state, "accepted");
    await receiveInboxEvent(db, statusEvent("delivered")); await receiveInboxEvent(db, statusEvent("sent"));
    await receiveInboxEvent(db, statusEvent("failed"));
    assert.equal((await db.select().from(schema.whatsAppMessages).where(eq(schema.whatsAppMessages.id, input.id)))[0].state, "delivered");
    const failed = { ...input, id: randomUUID() };
    globalThis.fetch = async () => { sends++; return Response.json({ error: { code: 131047 } }, { status: 400 }); };
    assert.equal((await sendInboxReply(db, failed)).state, "failed");
    assert.equal((await sendInboxReply(db, failed)).errorCode, "131047");
    const uncertain = { ...input, id: randomUUID() };
    globalThis.fetch = async () => { sends++; throw new Error("Lost response"); };
    assert.equal((await sendInboxReply(db, uncertain)).state, "unknown");
    const beforeRetry = sends;
    await sendInboxReply(db, uncertain); assert.equal(sends, beforeRetry);
    // Fast delivery may arrive before the POST response; the send result must not downgrade it.
    const fast = { ...input, id: randomUUID() };
    globalThis.fetch = async () => {
      sends++;
      const callback = statusEvent("read", phone.slice(1), "wamid.fast");
      callback.entry[0].changes[0].value.statuses[0].biz_opaque_callback_data = `inbox:${fast.id}`;
      await receiveInboxEvent(db, callback);
      return Response.json({ messages: [{ id: "wamid.fast" }] });
    };
    assert.equal((await sendInboxReply(db, fast)).state, "read");
    await db.insert(schema.requestLimits).values({ key: `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`, count: 50, expiresAt: new Date(Date.now() + 86400000) })
      .onConflictDoUpdate({ target: schema.requestLimits.key, set: { count: 50 } });
    await assert.rejects(() => sendInboxReply(db, { ...input, id: randomUUID() }), /limit reached/);
    await db.update(schema.whatsAppMessages).set({ occurredAt: new Date(Date.now() - 90000000) }).where(eq(schema.whatsAppMessages.direction, "in"));
    await assert.rejects(() => sendInboxReply(db, { ...input, id: randomUUID() }), /window is closed/);
    await assert.rejects(() => sendInboxReply(db, { ...input, id: randomUUID(), phone: "+923009999999" }), /window is closed/);
    // Bounded history pages do not drop rows at identical creation timestamps.
    for (let i = 0; i < 65; i++) await receive(event(60, `wamid.page.${i}`));
    const page = await inboxConversation(db, config, phone);
    assert.equal(page.messages.length, 60); assert.ok(page.older);
    const older = await inboxConversation(db, config, phone, page.older!);
    assert.equal(new Set([...page.messages, ...older.messages].map(m => m.id)).size, 71);
    const response = await GET(new Request(`${url}?phone=${encodeURIComponent(phone)}`, { headers: { cookie } }));
    assert.equal(response.status, 200); assert.equal(response.headers.get("cache-control"), "no-store");
    const attentionPhone = "+923111111111";
    const attention = event(0, "wamid.attention.1", config.phoneId, attentionPhone.slice(1));
    const value = attention.entry[0].changes[0].value;
    await receiveInboxEvent(db, { entry: [{ changes: [{ field: "messages", value: { ...value,
      contacts: [{ wa_id: attentionPhone.slice(1), profile: { name: "Synthetic profile" } }] } }] }] });
    const thread = async () => (await inboxConversations(db, config, "3111111111"))[0];
    assert.equal((await thread()).unreadCount, 1); assert.equal((await thread()).needsReply, true);
    assert.equal((await thread()).contactName, "Synthetic profile");
    assert.equal((await inboxConversations(db, config, "3111111111", "unread")).length, 1);
    assert.equal((await inboxConversations(db, config, "3111111111", "needs_reply")).length, 1);
    const firstIds = (await inboxConversation(db, config, attentionPhone)).messages.map(message => message.id);
    assert.equal((await thread()).unreadCount, 1, "GET does not mutate read state");
    await markInboxMessages(db, { ...config, phoneId: "another-shop" }, attentionPhone, firstIds, true);
    assert.equal((await thread()).unreadCount, 1, "read actions are scoped to receiving shop");
    await markInboxMessages(db, config, phone, firstIds, true);
    assert.equal((await thread()).unreadCount, 1, "read actions are scoped to customer");
    await markInboxMessages(db, config, attentionPhone, firstIds, false);
    assert.equal((await thread()).unreadCount, 0); assert.equal((await thread()).needsReply, true, "reading does not handle");
    await receiveInboxEvent(db, event(0, "wamid.attention.2", config.phoneId, attentionPhone.slice(1)));
    await markInboxMessages(db, config, attentionPhone, firstIds, true);
    assert.equal((await thread()).unreadCount, 1); assert.equal((await thread()).needsReply, true, "concurrent incoming survives older acknowledgment");
    const allIds = (await inboxConversation(db, config, attentionPhone)).messages.map(message => message.id);
    const actionResponse = await POST(new Request(url, { method: "POST", headers: { cookie, origin },
      body: JSON.stringify({ action: "handled", phone: attentionPhone, ids: allIds }) }));
    assert.equal(actionResponse.status, 200);
    await receiveInboxEvent(db, attention);
    assert.equal((await thread()).unreadCount, 0); assert.equal((await thread()).needsReply, false, "callback replay preserves handled/read flags");
    assert.equal((await inboxConversations(db, config, "3111111111", "needs_reply")).length, 0);
    await receiveInboxEvent(db, event(0, "wamid.attention.3", config.phoneId, attentionPhone.slice(1)));
    const replyId = randomUUID();
    const observedIds = (await inboxConversation(db, config, attentionPhone)).messages.filter(message => message.direction === "in").map(message => message.id);
    await db.insert(schema.whatsAppMessages).values({ id: replyId, phoneNumberId: config.phoneId, phone: attentionPhone, replyTo: observedIds,
      direction: "out", body: "Synthetic reply", state: "unknown", occurredAt: new Date() });
    assert.equal((await thread()).needsReply, true, "unknown send does not count as a reply");
    await db.update(schema.whatsAppMessages).set({ state: "accepted" }).where(eq(schema.whatsAppMessages.id, replyId));
    assert.equal((await thread()).needsReply, false, "accepted reply awaits delivery without asking for duplicate reply");
    await db.update(schema.whatsAppMessages).set({ state: "failed" }).where(eq(schema.whatsAppMessages.id, replyId));
    assert.equal((await thread()).needsReply, true, "delivery failure restores attention");
    await db.update(schema.whatsAppMessages).set({ state: "read" }).where(eq(schema.whatsAppMessages.id, replyId));
    await receiveInboxEvent(db, event(0, "wamid.attention.4", config.phoneId, attentionPhone.slice(1)));
    assert.equal((await thread()).needsReply, true, "new incoming after reply needs attention");
    const invalidAction = await POST(new Request(url, { method: "POST", headers: { cookie, origin }, body: JSON.stringify({ action: "delete" }) }));
    assert.equal(invalidAction.status, 400);
    console.log("PASS unread/profile names, filtered attention lists, explicit handled action, exact-ID concurrency, replay and failed/new reply attention");
    assert.equal((await db.select().from(schema.orders)).length, 0);
    assert.equal((await db.select().from(schema.stockMovements)).length, 0);
    process.env.WHATSAPP_INBOX_ENABLED = "false";
    assert.deepEqual(await (await GET(new Request(url, { headers: { cookie } }))).json(), { enabled: false });
    await assert.rejects(() => sendInboxReply(db, { ...input, id: randomUUID() }), /not enabled/);
    console.log("PASS authenticated inbox, signed scoped reception, duplicate/old/future callbacks, 24-hour window and unsupported sender rejection");
    console.log("PASS reply idempotency, delivery ordering, fast callback, ambiguous/rejected send, shared daily limit and bounded pagination");
    console.log("PASS COD disabled independently, inbox switch, no messages sent to Meta and no order/stock changes");
  } finally {
    globalThis.fetch = originalFetch; globals.folioDb = undefined; globals.folioDbUrl = undefined; await client.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
