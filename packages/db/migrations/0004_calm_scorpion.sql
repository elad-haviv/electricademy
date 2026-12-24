CREATE TABLE "project_file" (
	"user_id" text NOT NULL,
	"course" text NOT NULL,
	"data" jsonb NOT NULL,
	"revision" integer DEFAULT 1 NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "project_file_user_id_course_pk" PRIMARY KEY("user_id","course")
);
--> statement-breakpoint
ALTER TABLE "project_file" ADD CONSTRAINT "project_file_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;