ALTER TABLE "whatsapp_messages" ADD COLUMN "contact_name" text;--> statement-breakpoint
ALTER TABLE "whatsapp_messages" ADD COLUMN "read_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "whatsapp_messages" ADD COLUMN "handled_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "whatsapp_messages" ADD COLUMN "reply_to" jsonb DEFAULT '[]'::jsonb NOT NULL;