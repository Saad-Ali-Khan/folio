import { sql } from "drizzle-orm";
import { index, integer, jsonb, pgTable, serial, text, timestamp, uniqueIndex } from "drizzle-orm/pg-core";
import type { EditionCandidate } from "../edition-types";

export const books = pgTable("books", {
  id: serial("id").primaryKey(),
  isbn: text("isbn").notNull(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  author: text("author").notNull(),
  description: text("description").notNull().default(""),
  priceCents: integer("price_cents").notNull(),
  stock: integer("stock").notNull().default(0),
  coverUrl: text("cover_url"),
  status: text("status").notNull().default("draft"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [index("books_canonical_isbn_idx").on(sql`folio_isbn_key(${table.isbn})`),
  uniqueIndex("books_unverified_key_unique").on(table.isbn).where(sql`folio_isbn_key(${table.isbn}) IS NULL`)]);

export const orders = pgTable("orders", {
  id: serial("id").primaryKey(),
  stripeSessionId: text("stripe_session_id").unique(),
  checkoutId: text("checkout_id").unique(),
  paymentMethod: text("payment_method").notNull().default("stripe"),
  phone: text("phone"),
  collectedAt: timestamp("collected_at", { withTimezone: true }),
  remittedAt: timestamp("remitted_at", { withTimezone: true }),
  remittanceReference: text("remittance_reference"),
  remittedCents: integer("remitted_cents"),
  currency: text("currency").notNull().default("pkr"),
  subtotalCents: integer("subtotal_cents").notNull().default(0),
  shippingCents: integer("shipping_cents").notNull().default(0),
  shippingAddress: jsonb("shipping_address"),
  paymentIntentId: text("payment_intent_id").unique(),
  refundedCents: integer("refunded_cents").notNull().default(0),
  fulfillmentStatus: text("fulfillment_status").notNull().default("unfulfilled"),
  trackingNumber: text("tracking_number"),
  email: text("email"),
  totalCents: integer("total_cents").notNull(),
  status: text("status").notNull().default("paid"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const codRequests = pgTable("cod_requests", {
  id: text("id").primaryKey(),
  phone: text("phone").notNull(),
  delivery: jsonb("delivery").$type<CodDelivery>().notNull(),
  lines: jsonb("lines").$type<CheckoutLine[]>().notNull(),
  totalCents: integer("total_cents").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  orderId: integer("order_id").references(() => orders.id),
});

export const codWhatsApp = pgTable("cod_whatsapp", {
  requestId: text("request_id").primaryKey().references(() => codRequests.id, { onDelete: "cascade" }),
  checkoutKey: text("checkout_key").notNull().unique(),
  fingerprint: text("fingerprint").notNull(),
  consentAt: timestamp("consent_at", { withTimezone: true }).notNull().defaultNow(),
  consentVersion: text("consent_version").notNull(),
  phoneNumberId: text("phone_number_id").notNull(),
  templateName: text("template_name").notNull(),
  state: text("state").notNull().default("sending"),
  messageId: text("message_id").unique(),
  confirmation: text("confirmation").notNull().default("pending"),
  acknowledgmentId: text("acknowledgment_id").references(() => whatsAppMessages.id, { onDelete: "set null" }),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export type CodDelivery = {
  name: string;
  address: { line1: string; line2: string; city: string; country: "PK" };
};

export const whatsAppMessages = pgTable("whatsapp_messages", {
  id: text("id").primaryKey(),
  phoneNumberId: text("phone_number_id").notNull(),
  phone: text("phone").notNull(),
  direction: text("direction").notNull(),
  providerId: text("provider_id"),
  body: text("body").notNull(),
  kind: text("kind").notNull().default("text"),
  state: text("state").notNull(),
  errorCode: text("error_code"),
  contactName: text("contact_name"),
  media: jsonb("media").$type<{ id: string; mime: string; sha256: string; filename: string | null }>(),
  readAt: timestamp("read_at", { withTimezone: true }),
  handledAt: timestamp("handled_at", { withTimezone: true }),
  replyTo: jsonb("reply_to").$type<string[]>().notNull().default([]),
  occurredAt: timestamp("occurred_at", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex("whatsapp_messages_provider_unique").on(table.phoneNumberId, table.providerId),
  index("whatsapp_messages_conversation_idx").on(table.phoneNumberId, table.phone, table.createdAt),
]);

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: integer("order_id")
    .notNull()
    .references(() => orders.id, { onDelete: "cascade" }),
  bookId: integer("book_id")
    .notNull()
    .references(() => books.id),
  title: text("title").notNull(),
  priceCents: integer("price_cents").notNull(),
  qty: integer("qty").notNull(),
  returnedQty: integer("returned_qty").notNull().default(0),
});

export const smsCommands = pgTable("sms_commands", {
  id: serial("id").primaryKey(),
  messageSid: text("message_sid").notNull().unique(),
  fromNumber: text("from_number").notNull(),
  command: text("command").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const telegramUpdates = pgTable("telegram_updates", {
  id: serial("id").primaryKey(),
  updateId: text("update_id").notNull().unique(),
  chatId: text("chat_id").notNull(),
  command: text("command").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const discordCommands = pgTable("discord_commands", {
  id: serial("id").primaryKey(),
  messageId: text("message_id").notNull().unique(),
  channelId: text("channel_id").notNull(),
  command: text("command").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export type Book = typeof books.$inferSelect;
export const bookEditions = pgTable("book_editions", {
  bookId: integer("book_id").primaryKey().references(() => books.id, { onDelete: "cascade" }),
  publisher: text("publisher").notNull().default(""),
  translator: text("translator").notNull().default(""),
  language: text("language").notNull().default(""),
  edition: text("edition").notNull().default(""),
  evidence: text("evidence").notNull().default(""),
  reviewStatus: text("review_status").notNull().default("unverified"),
  candidates: jsonb("candidates").$type<EditionCandidate[]>().notNull().default([]),
  revision: integer("revision").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});
export const bookPhotos = pgTable("book_photos", {
  bookId: integer("book_id").primaryKey().references(() => books.id, { onDelete: "cascade" }),
  data: text("data").notNull(),
  objectKey: text("object_key"),
});
// Includes uncertain uploads: capacity is never automatically released on error.
export const photoObjects = pgTable("photo_objects", {
  key: text("key").primaryKey(),
  bytes: integer("bytes").notNull(),
  state: text("state").notNull().default("reserved"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});
export const photoUploadMonths = pgTable("photo_upload_months", {
  month: text("month").primaryKey(),
  attempts: integer("attempts").notNull().default(0),
  reads: integer("reads").notNull().default(0),
});
export const pendingCovers = pgTable("pending_covers", {
  id: text("id").primaryKey(), sourceMessageId: text("source_message_id").notNull().unique(),
  userId: text("user_id").notNull(), channelId: text("channel_id").notNull(),
  objectKey: text("object_key").notNull(), qty: integer("qty").notNull(),
  state: text("state").notNull().default("uploading"), claimId: text("claim_id"),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  cleanedAt: timestamp("cleaned_at", { withTimezone: true }),
});
export const coverBarcodeChoices = pgTable("cover_barcode_choices", {
  id: text("id").primaryKey(), sourceMessageId: text("source_message_id").notNull().unique(),
  userId: text("user_id").notNull(), channelId: text("channel_id").notNull(),
  metadata: jsonb("metadata").$type<import("../import-metadata").ImportMetadata>().notNull(),
  coverIds: jsonb("cover_ids").$type<string[]>().notNull(),
  qty: integer("qty").notNull(), explicitQty: integer("explicit_qty").notNull().default(0),
  state: text("state").notNull().default("pending"),
  result: jsonb("result").$type<import("../pending-covers").CoverReply>(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});
export type Order = typeof orders.$inferSelect;

export const stockMovements = pgTable("stock_movements", {
 id: serial("id").primaryKey(), bookId: integer("book_id").notNull(),
 delta: integer("delta").notNull(), before: integer("before_qty").notNull(),
 after: integer("after_qty").notNull(), reason: text("reason").notNull(),
 createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(),
});

export type CheckoutLine = {bookId:number; title:string; author:string; isbn:string; priceCents:number; qty:number};
export const checkouts = pgTable("checkouts", {
 id: text("id").primaryKey(),
 clientKey: text("client_key"),
 status: text("status").notNull().default("held"),
 stripeSessionId: text("stripe_session_id").unique(),
 lines: jsonb("lines").$type<CheckoutLine[]>().notNull(),
 params: jsonb("params").$type<import("stripe").default.Checkout.SessionCreateParams>().notNull(),
 createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(),
});

export const requestLimits = pgTable("request_limits", {
  key: text("key").primaryKey(),
  count: integer("count").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const discordStockChoices = pgTable("discord_stock_choices", {
  id: text("id").primaryKey(),
  sourceMessageId: text("source_message_id").notNull().unique(),
  userId: text("user_id").notNull(),
  channelId: text("channel_id").notNull(),
  bookIds: jsonb("book_ids").$type<number[]>().notNull(),
  verb: text("verb").$type<import("../inventory-command").InventoryVerb>().notNull(),
  qty: integer("qty"),
  resolved: integer("resolved").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
});

export const orderReturns = pgTable("order_returns", {
 reference: text("reference").primaryKey(),
 orderItemId: integer("order_item_id").notNull().references(()=>orderItems.id),
 qty: integer("qty").notNull(),
 createdAt: timestamp("created_at", {withTimezone:true}).notNull().defaultNow(),
});

export const titleChoices = pgTable("title_choices", {
 id: text("id").primaryKey(),
 sourceMessageId:text("source_message_id").notNull().unique(),
 channelId:text("channel_id").notNull(),
 userId:text("user_id").notNull(),
 metadata:jsonb("metadata").$type<import("../import-metadata").ImportMetadata>().notNull(),
 qty:integer("qty").notNull(),
 bookId:integer("book_id"),
 state:text("state").notNull().default("pending"),
 expiresAt:timestamp("expires_at",{withTimezone:true}).notNull(),
});
