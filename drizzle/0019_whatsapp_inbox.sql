CREATE TABLE "whatsapp_messages" (
	"id" text PRIMARY KEY NOT NULL,
	"phone_number_id" text NOT NULL,
	"phone" text NOT NULL,
	"direction" text NOT NULL,
	"provider_id" text,
	"body" text NOT NULL,
	"kind" text DEFAULT 'text' NOT NULL,
	"state" text NOT NULL,
	"error_code" text,
	"occurred_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX "whatsapp_messages_provider_unique" ON "whatsapp_messages" USING btree ("phone_number_id","provider_id");--> statement-breakpoint
CREATE INDEX "whatsapp_messages_conversation_idx" ON "whatsapp_messages" USING btree ("phone_number_id","phone","created_at");