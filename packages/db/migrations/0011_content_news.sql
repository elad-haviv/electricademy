CREATE TABLE "published_content" (
	"key" text PRIMARY KEY NOT NULL,
	"since" timestamp DEFAULT now() NOT NULL,
	"told_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "notification" ADD COLUMN "subject" text;--> statement-breakpoint
ALTER TABLE "notification" ADD COLUMN "items" jsonb;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "muted_news" jsonb DEFAULT '[]'::jsonb NOT NULL;