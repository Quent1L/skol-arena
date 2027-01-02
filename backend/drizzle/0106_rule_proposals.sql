-- Rule changes waiting for a super admin. Apart from `rules`: a proposal has no effect until accepted.
DO $$ BEGIN
  CREATE TYPE "rule_proposal_kind" AS ENUM ('create', 'adjust', 'rewrite', 'disable');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
DO $$ BEGIN
  CREATE TYPE "rule_proposal_status" AS ENUM ('pending', 'accepted', 'rejected');
EXCEPTION WHEN duplicate_object THEN null; END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "rule_proposals" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "kind" "rule_proposal_kind" NOT NULL,
  "status" "rule_proposal_status" DEFAULT 'pending' NOT NULL,
  "rule_id" uuid REFERENCES "rules"("id") ON DELETE set null,
  "rule_updated_at" timestamp with time zone,
  "payload" jsonb,
  "reason" text NOT NULL,
  "simulation" jsonb NOT NULL,
  "source" text NOT NULL,
  "created_by" uuid NOT NULL REFERENCES "app_users"("id") ON DELETE restrict,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "reviewed_by" uuid REFERENCES "app_users"("id") ON DELETE set null,
  "reviewed_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "rule_proposals_status_created_idx" ON "rule_proposals" ("status", "created_at" DESC);
