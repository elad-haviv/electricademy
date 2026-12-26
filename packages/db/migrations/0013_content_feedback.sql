CREATE TABLE "content_feedback" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"about" text NOT NULL,
	"title" text NOT NULL,
	"href" text NOT NULL,
	"place" text,
	"excerpt" text,
	"kind" text,
	"note" text NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"reason" text,
	"answer" text,
	"decided_by" text,
	"decided_at" timestamp,
	"fixed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "notification" ADD COLUMN "feedback_id" integer;--> statement-breakpoint
ALTER TABLE "content_feedback" ADD CONSTRAINT "content_feedback_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "content_feedback" ADD CONSTRAINT "content_feedback_decided_by_user_id_fk" FOREIGN KEY ("decided_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "content_feedback_status_idx" ON "content_feedback" USING btree ("status","fixed_at");--> statement-breakpoint
CREATE INDEX "content_feedback_user_idx" ON "content_feedback" USING btree ("user_id","created_at");--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_feedback_id_content_feedback_id_fk" FOREIGN KEY ("feedback_id") REFERENCES "public"."content_feedback"("id") ON DELETE cascade ON UPDATE no action;