ALTER TABLE "exam" ADD COLUMN "total_points" numeric(7, 2) DEFAULT 10 NOT NULL;--> statement-breakpoint
ALTER TABLE "exam_question" ADD COLUMN "points" numeric(7, 2);