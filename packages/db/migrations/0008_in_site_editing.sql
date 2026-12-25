CREATE TYPE "public"."content_request_status" AS ENUM('open', 'in_progress', 'waiting', 'closed');--> statement-breakpoint
CREATE TABLE "content_edit" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb,
	"base" jsonb,
	"draft" jsonb,
	"draft_base" jsonb,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_request" (
	"id" serial PRIMARY KEY NOT NULL,
	"path" text NOT NULL,
	"excerpt" text,
	"note" text NOT NULL,
	"status" "content_request_status" DEFAULT 'open' NOT NULL,
	"answer" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "content_revision" (
	"id" serial PRIMARY KEY NOT NULL,
	"key" text NOT NULL,
	"action" text NOT NULL,
	"before" jsonb,
	"after" jsonb,
	"before_base" jsonb,
	"actor_id" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "media_file" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"alt" text DEFAULT '' NOT NULL,
	"mime" text NOT NULL,
	"size" integer NOT NULL,
	"width" integer,
	"height" integer,
	"bytes" "bytea" NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN "hidden_at" timestamp;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "hidden_at" timestamp;--> statement-breakpoint
ALTER TABLE "content_revision" ADD CONSTRAINT "content_revision_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_revision_key_idx" ON "content_revision" USING btree ("key");--> statement-breakpoint
CREATE INDEX "content_revision_created_idx" ON "content_revision" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "media_file_created_idx" ON "media_file" USING btree ("created_at");--> statement-breakpoint
-- uncompressed, so that a part of a film is read without the rest of it
ALTER TABLE "media_file" ALTER COLUMN "bytes" SET STORAGE EXTERNAL;
