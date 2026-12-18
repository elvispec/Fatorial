CREATE TABLE "exam_print" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"code" text NOT NULL,
	"key_hash" text NOT NULL,
	"layout_version" smallint NOT NULL,
	"snapshot" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam" ADD COLUMN "answer_sheet" text DEFAULT 'inicio' NOT NULL;--> statement-breakpoint
ALTER TABLE "exam" ADD COLUMN "duplex" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_print" ADD CONSTRAINT "exam_print_exam_id_exam_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exam"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exam_print_code_idx" ON "exam_print" USING btree ("code");--> statement-breakpoint
CREATE UNIQUE INDEX "exam_print_exam_hash_idx" ON "exam_print" USING btree ("exam_id","key_hash");