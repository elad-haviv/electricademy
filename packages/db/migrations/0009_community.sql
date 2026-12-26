CREATE TABLE "community_log" (
	"id" serial PRIMARY KEY NOT NULL,
	"thread_id" integer,
	"post_id" integer,
	"kind" text NOT NULL,
	"actor_id" text,
	"subject_id" text,
	"reason" text,
	"note" text,
	"before" jsonb,
	"after" jsonb,
	"undone_at" timestamp,
	"appeal" text,
	"appealed_at" timestamp,
	"appeal_accepted" boolean,
	"appeal_answer" text,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "notification" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"thread_id" integer,
	"post_id" integer,
	"log_id" integer,
	"actor_id" text,
	"count" integer DEFAULT 1 NOT NULL,
	"read_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "thread_member" (
	"user_id" text NOT NULL,
	"thread_id" integer NOT NULL,
	"last_read_post_id" integer DEFAULT 0 NOT NULL,
	"following" boolean DEFAULT false NOT NULL,
	CONSTRAINT "thread_member_user_id_thread_id_pk" PRIMARY KEY("user_id","thread_id")
);
--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN "doc" jsonb;--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "post" ADD COLUMN "edited_at" timestamp;--> statement-breakpoint
ALTER TABLE "report" ADD COLUMN "detail" text;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "doc" jsonb;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "accepted_by_manager" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "pinned_at" timestamp;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "locked_at" timestamp;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "deleted_at" timestamp;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "edited_at" timestamp;--> statement-breakpoint
ALTER TABLE "thread" ADD COLUMN "last_activity_at" timestamp DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "suspended_until" timestamp;--> statement-breakpoint
ALTER TABLE "community_log" ADD CONSTRAINT "community_log_thread_id_thread_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."thread"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_log" ADD CONSTRAINT "community_log_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_log" ADD CONSTRAINT "community_log_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "community_log" ADD CONSTRAINT "community_log_subject_id_user_id_fk" FOREIGN KEY ("subject_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_thread_id_thread_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."thread"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_post_id_post_id_fk" FOREIGN KEY ("post_id") REFERENCES "public"."post"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_log_id_community_log_id_fk" FOREIGN KEY ("log_id") REFERENCES "public"."community_log"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notification" ADD CONSTRAINT "notification_actor_id_user_id_fk" FOREIGN KEY ("actor_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "thread_member" ADD CONSTRAINT "thread_member_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "thread_member" ADD CONSTRAINT "thread_member_thread_id_thread_id_fk" FOREIGN KEY ("thread_id") REFERENCES "public"."thread"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "community_log_thread_idx" ON "community_log" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "community_log_created_idx" ON "community_log" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "community_log_subject_idx" ON "community_log" USING btree ("subject_id");--> statement-breakpoint
CREATE INDEX "notification_user_idx" ON "notification" USING btree ("user_id","read_at");--> statement-breakpoint
CREATE INDEX "thread_member_thread_idx" ON "thread_member" USING btree ("thread_id");--> statement-breakpoint
CREATE INDEX "post_author_idx" ON "post" USING btree ("author_id");--> statement-breakpoint
CREATE UNIQUE INDEX "report_open_idx" ON "report" USING btree ("reporter_id","target_type","target_id") WHERE not "report"."resolved";--> statement-breakpoint
CREATE INDEX "thread_activity_idx" ON "thread" USING btree ("last_activity_at");--> statement-breakpoint
CREATE INDEX "thread_lesson_idx" ON "thread" USING btree ("lesson_path");--> statement-breakpoint
CREATE UNIQUE INDEX "user_display_name_idx" ON "user" USING btree (lower("display_name"));--> statement-breakpoint
UPDATE "thread" SET "last_activity_at" = greatest("created_at", coalesce((SELECT max("created_at") FROM "post" WHERE "post"."thread_id" = "thread"."id"), "created_at"));
