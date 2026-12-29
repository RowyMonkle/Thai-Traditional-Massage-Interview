CREATE TABLE "service_approvals" (
	"approval_id" serial PRIMARY KEY NOT NULL,
	"service_id" integer NOT NULL,
	"current_stage" integer DEFAULT 1 NOT NULL,
	"status" "approval_status" DEFAULT 'incoming' NOT NULL,
	"admin_notes" text,
	"reviewed_by" integer,
	"reviewed_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "massage_services" ADD COLUMN "status" varchar(20) DEFAULT 'incoming' NOT NULL;--> statement-breakpoint
ALTER TABLE "service_approvals" ADD CONSTRAINT "service_approvals_service_id_massage_services_service_id_fk" FOREIGN KEY ("service_id") REFERENCES "public"."massage_services"("service_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_approvals" ADD CONSTRAINT "service_approvals_reviewed_by_users_id_fk" FOREIGN KEY ("reviewed_by") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
-- services that existed before the review flow stay public: mark them approved with a finished review row
UPDATE "massage_services" SET "status" = 'approved';--> statement-breakpoint
INSERT INTO "service_approvals" ("service_id", "current_stage", "status", "admin_notes", "reviewed_at") SELECT "service_id", 3, 'approved', 'approved automatically when service review was introduced', now() FROM "massage_services";
