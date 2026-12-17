CREATE TABLE "exam_page" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"exam_id" uuid NOT NULL,
	"placement" text NOT NULL,
	"position" integer NOT NULL,
	"content" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "exam" ADD COLUMN "font_family" text DEFAULT 'arial' NOT NULL;--> statement-breakpoint
ALTER TABLE "exam" ADD COLUMN "font_size" smallint DEFAULT 11 NOT NULL;--> statement-breakpoint
ALTER TABLE "exam" ADD COLUMN "header_mode" text DEFAULT 'completo' NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_page" ADD CONSTRAINT "exam_page_exam_id_exam_id_fk" FOREIGN KEY ("exam_id") REFERENCES "public"."exam"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "exam_page_exam_idx" ON "exam_page" USING btree ("exam_id","placement","position");