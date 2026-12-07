import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle } from "drizzle-orm/pglite";
import { eq } from "drizzle-orm";
import type { Database } from "../lib/db";
import * as schema from "../lib/db/schema";
import { ADMIN_COOKIE, issueSession } from "../lib/admin-auth";
import { GET, POST } from "../app/api/admin/whatsapp/dispatch/route";
import { dispatchUpdateState, sendDispatchUpdate } from "../lib/whatsapp-dispatch";
import { receiveInboxEvent } from "../lib/whatsapp-inbox";
import { createCodRequest } from "../lib/cod-order";
import { DISPATCH_TEMPLATE_NAME, dispatchText } from "../lib/whatsapp-dispatch-content";

async function main() {
  delete process.env.DATABASE_URL;
  Object.assign(process.env, { WHATSAPP_INBOX_ENABLED: "true", WHATSAPP_DISPATCH_ENABLED: "true", WHATSAPP_PROVIDER: "meta",
    WHATSAPP_PHONE_NUMBER_ID: "12345", WHATSAPP_ACCESS_TOKEN: "fake-token", WHATSAPP_APP_SECRET: "fake-secret",
    WHATSAPP_WEBHOOK_VERIFY_TOKEN: "fake-verify", ADMIN_PIN: "fake-pin", ADMIN_SESSION_SECRET: "fake-admin-secret" });
  const engine = new PGlite(), originalFetch = globalThis.fetch;
  const globals = globalThis as typeof globalThis & { folioDb?: Promise<Database>; folioDbUrl?: string };
  try {
    for (const name of readdirSync("drizzle").filter(name => name.endsWith(".sql")).sort()) await engine.exec(readFileSync(`drizzle/${name}`, "utf8"));
    const db = drizzle(engine, { schema }) as unknown as Database;
    globals.folioDb = Promise.resolve(db); globals.folioDbUrl = undefined;
    const phone = "+923001234567", tracking = "TEST000123";
    async function make(consent = true, fulfillmentStatus = "shipped") {
      const key = randomUUID();
      const [order] = await db.insert(schema.orders).values({ phone, paymentMethod: "cod", status: "cash_due", fulfillmentStatus,
        checkoutId: key, trackingNumber: tracking, totalCents: 325000 }).returning();
      if (consent) {
        await db.insert(schema.codRequests).values({ id: key, orderId: order.id, phone, lines: [], delivery: { name: "Synthetic buyer",
          address: { line1: "Test", line2: "", city: "Test", country: "PK" } }, totalCents: 325000, expiresAt: new Date(Date.now() - 4 * 86400000) });
        await db.insert(schema.codWhatsApp).values({ requestId: key, checkoutKey: key, fingerprint: "fake", consentVersion: "cod-confirmation-2026-12-02",
          phoneNumberId: "12345", templateName: "folio_cod_confirm" });
      }
      return { orderId: order.id, courier: "TCS", tracking, phone };
    }
    let attempts = 0, behavior = "accept";
    globalThis.fetch = async (url, init) => {
      attempts++;
      assert.equal(url, "https://graph.facebook.com/v25.0/12345/messages"); assert.equal(init?.redirect, "manual");
      assert.equal(new Headers(init?.headers).get("authorization"), "Bearer fake-token");
      const body = JSON.parse(String(init?.body)); assert.equal(body.type, "template"); assert.equal(body.template.name, DISPATCH_TEMPLATE_NAME);
      assert.equal(body.template.language.code, "en"); assert.equal(body.to, phone.slice(1));
      assert.equal(body.template.components[0].parameters[1].text, "TCS");
      if (behavior === "timeout") throw Error("Synthetic lost response");
      if (behavior === "reject") return Response.json({ error: { code: 132001 } }, { status: 400 });
      if (behavior === "redirect") return new Response(null, { status: 302 });
      if (behavior === "fast") await receiveInboxEvent(db, { entry: [{ changes: [{ field: "messages", value: {
        messaging_product: "whatsapp", metadata: { phone_number_id: "12345" }, statuses: [{ id: `wamid.dispatch.${attempts}`,
          recipient_id: phone.slice(1), status: "delivered", biz_opaque_callback_data: body.biz_opaque_callback_data }],
      } }] }] });
      return Response.json({ messages: [{ id: `wamid.dispatch.${attempts}` }] });
    };
    const url = "http://localhost:3000/api/admin/whatsapp/dispatch", cookie = `${ADMIN_COOKIE}=${issueSession()}`;
    assert.equal((await GET(new Request(url + "?id=1"))).status, 401);
    assert.equal((await POST(new Request(url, { method: "POST", headers: { cookie, origin: "https://wrong.example" } }))).status, 403);
    assert.equal((await GET(new Request(url + "?id=bad", { headers: { cookie } }))).status, 400);
    const first = await make();
    assert.equal((await dispatchUpdateState(db, first.orderId)).message, null);
    await assert.rejects(() => sendDispatchUpdate(db, { ...first, phone: "+923009999999" }), /details changed/);
    await assert.rejects(() => sendDispatchUpdate(db, { ...first, tracking: "changed" }), /details changed/);
    await assert.rejects(() => sendDispatchUpdate(db, { ...first, courier: "bad\nname" }), /courier name/);
    await assert.rejects(() => sendDispatchUpdate(db, { ...first, orderId: 999999 }), /not found/);
    const noConsent = await make(false), packed = await make(true, "packed");
    await assert.rejects(() => sendDispatchUpdate(db, noConsent), /no recorded WhatsApp consent/);
    await assert.rejects(() => sendDispatchUpdate(db, packed), /only for shipped/);
    assert.equal(attempts, 0);
    // Consent survives later checkout cleanup even after the original request expires.
    const [book] = await db.insert(schema.books).values({ isbn: "dispatch-fixture", slug: "dispatch-fixture", title: "Synthetic", author: "Test", priceCents: 300000, stock: 3, status: "published" }).returning();
    await createCodRequest(db, "+923001234568", { name: "Test", address: { line1: "Test", line2: "", city: "Test", country: "PK" } }, [{ id: book.id, qty: 1 }], 325000);
    const [consent] = await db.select().from(schema.codRequests).where(eq(schema.codRequests.orderId, first.orderId));
    assert.ok(consent, "approved primary request and its consent retained after four days");
    const submit = () => POST(new Request(url, { method: "POST", headers: { cookie, origin: "http://localhost:3000" }, body: JSON.stringify(first) }));
    const sent = await submit(); assert.equal(sent.status, 200);
    const message = (await sent.json()).message;
    assert.equal(message.body, dispatchText(first.orderId, "TCS", tracking)); assert.equal(message.state, "accepted");
    // No incoming message exists: a valid approved template may deliver outside the reply window.
    assert.equal(attempts, 1);
    await submit(); await sendDispatchUpdate(db, { ...first, courier: "Changed courier" }); assert.equal(attempts, 1);
    assert.equal((await dispatchUpdateState(db, first.orderId)).message?.id, message.id);
    const concurrent = await make();
    await Promise.all([sendDispatchUpdate(db, concurrent), sendDispatchUpdate(db, concurrent)]); assert.equal(attempts, 2);
    for (const mode of ["timeout", "reject", "redirect", "fast"]) {
      behavior = mode; const input = await make();
      const result = await sendDispatchUpdate(db, input);
      const count: number = attempts;
      assert.equal(result.state, mode === "fast" ? "delivered" : mode === "reject" ? "failed" : "unknown");
      await sendDispatchUpdate(db, input); assert.equal(attempts, count, `${mode} is never automatically resent`);
    }
    const limit = `cod:whatsapp:daily:${new Date().toISOString().slice(0, 10)}`;
    await db.update(schema.requestLimits).set({ count: 50 }).where(eq(schema.requestLimits.key, limit));
    const overBudget = await make();
    await assert.rejects(() => sendDispatchUpdate(db, overBudget), /Daily WhatsApp message limit/);
    process.env.WHATSAPP_DISPATCH_ENABLED = "false";
    assert.equal((await dispatchUpdateState(db, first.orderId)).enabled, false);
    await assert.rejects(() => sendDispatchUpdate(db, first), /not enabled/);
    assert.equal((await db.select().from(schema.books).where(eq(schema.books.id, book.id)))[0].stock, 3);
    assert.ok((await db.select().from(schema.orders)).every(order => order.status === "cash_due"));
    console.log("PASS isolated dispatch updates: admin/origin, shipped-order and consent guards, stale-data protection, exact template preview, closed-window send, replay/concurrent claims, fast delivery and uncertainty, shared budget, flag-off and unchanged stock/cash.");
  } finally { globalThis.fetch = originalFetch; delete globals.folioDb; delete globals.folioDbUrl; await engine.close(); }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
