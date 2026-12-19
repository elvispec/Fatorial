CREATE TABLE "exam_result" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"print_id" uuid NOT NULL,
	"version_label" text NOT NULL,
	"class_name" text DEFAULT '' NOT NULL,
	"call_number" smallint NOT NULL,
	"answers" jsonb NOT NULL,
	"adjusted" smallint[] DEFAULT '{}' NOT NULL,
	"call_number_adjusted" boolean DEFAULT false NOT NULL,
	"source" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam" ADD COLUMN "key_adjustments" jsonb DEFAULT '{}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_result" ADD CONSTRAINT "exam_result_exam_id_exam_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exam"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "exam_result" ADD CONSTRAINT "exam_result_print_id_exam_print_id_fk" FOREIGN KEY ("print_id") REFERENCES "public"."exam_print"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "exam_result_student_idx" ON "exam_result" USING btree ("exam_id","class_name","call_number");--> statement-breakpoint
CREATE INDEX "exam_result_print_idx" ON "exam_result" USING btree ("print_id");