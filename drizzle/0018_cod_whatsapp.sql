CREATE TABLE "cod_whatsapp" (
	"request_id" text PRIMARY KEY NOT NULL,
	"checkout_key" text NOT NULL,
	"fingerprint" text NOT NULL,
	"consent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"consent_version" text NOT NULL,
	"phone_number_id" text NOT NULL,
	"template_name" text NOT NULL,
	"state" text DEFAULT 'sending' NOT NULL,
	"message_id" text,
	"confirmation" text DEFAULT 'pending' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "cod_whatsapp_checkout_key_unique" UNIQUE("checkout_key"),
	CONSTRAINT "cod_whatsapp_message_id_unique" UNIQUE("message_id")
);
--> statement-breakpoint
ALTER TABLE "cod_whatsapp" ADD CONSTRAINT "cod_whatsapp_request_id_cod_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."cod_requests"("id") ON DELETE cascade ON UPDATE no action;