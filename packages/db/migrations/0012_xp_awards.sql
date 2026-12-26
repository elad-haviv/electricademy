CREATE TABLE "xp_award" (
	"user_id" text NOT NULL,
	"kind" text NOT NULL,
	"ref" text NOT NULL,
	"amount" integer NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "xp_award_user_id_kind_ref_pk" PRIMARY KEY("user_id","kind","ref")
);
--> statement-breakpoint
ALTER TABLE "exam_comment" ADD COLUMN "helped_at" timestamp;--> statement-breakpoint
ALTER TABLE "xp_award" ADD CONSTRAINT "xp_award_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "xp_award_ref_idx" ON "xp_award" USING btree ("kind","ref");--> statement-breakpoint
-- What was finished, or helped someone, before it gave XP. The amounts and the conditions are those of the code (lib/xp.ts, lib/community/helpXp.ts).
WITH given AS (
	INSERT INTO "xp_award" ("user_id", "kind", "ref", "amount", "created_at")
	SELECT "user_id", 'exam', "quiz_key", 30, min("created_at") FROM "quiz_attempt"
	WHERE "quiz_key" LIKE 'license-exam:%' AND "total" > 0 AND (SELECT count(*) FROM jsonb_object_keys("answers")) >= "total"
	GROUP BY "user_id", "quiz_key"
	UNION ALL
	SELECT "user_id", 'exam', 'course:' || "course", 30, "updated_at" FROM "course_progress"
	WHERE jsonb_typeof("state"->'final') = 'object'
	UNION ALL
	SELECT p."author_id", 'help', 'thread:' || t."id", 15, p."created_at" FROM "thread" t
	JOIN "post" p ON p."id" = t."accepted_post_id"
	JOIN "user" u ON u."id" = p."author_id"
	WHERE p."hidden_at" IS NULL AND p."deleted_at" IS NULL AND p."author_id" <> t."author_id" AND NOT (t."accepted_by_manager" AND u."role" = 'admin')
		AND NOT EXISTS (SELECT 1 FROM "community_log" l WHERE l."post_id" = p."id" AND l."kind" = 'warn' AND l."undone_at" IS NULL)
	ON CONFLICT DO NOTHING
	RETURNING "user_id", "amount"
)
UPDATE "user" SET "xp" = "xp" + s."amount" FROM (SELECT "user_id", sum("amount")::int AS "amount" FROM given GROUP BY "user_id") s WHERE "user"."id" = s."user_id";
