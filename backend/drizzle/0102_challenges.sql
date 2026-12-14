-- Challenges (ranked only): a Bo1/Bo3/Bo5 series between two equal sides with an MMR stake.
-- Only the lifecycle up to acceptance is stored; what the series settled is derived by the
-- MMR replay and cached in challenge_results.
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_enabled" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_formats" text[] DEFAULT '{bo1,bo3,bo5}' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_stakes" integer[] DEFAULT '{30,40,50}' NOT NULL;
--> statement-breakpoint
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_default_stake" integer DEFAULT 40 NOT NULL;
--> statement-breakpoint
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_response_delay_hours" integer DEFAULT 48 NOT NULL;
--> statement-breakpoint
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_duration_days" integer DEFAULT 14 NOT NULL;
--> statement-breakpoint
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_max_active" integer DEFAULT 2 NOT NULL;
--> statement-breakpoint
ALTER TABLE "ranked_season_configs" ADD COLUMN IF NOT EXISTS "challenge_shield_min_gain" integer DEFAULT 5 NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "challenges" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tournament_id" uuid NOT NULL REFERENCES "tournaments"("id") ON DELETE CASCADE,
  "challenger_id" uuid NOT NULL REFERENCES "app_users"("id") ON DELETE CASCADE,
  "format" text NOT NULL,
  "stake" integer NOT NULL,
  "shield_min_gain" integer NOT NULL,
  "message" varchar(140),
  "status" text DEFAULT 'pending' NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "respond_by" timestamp with time zone NOT NULL,
  "accepted_at" timestamp with time zone,
  "deadline" timestamp with time zone,
  "quota_week" date,
  "closed_at" timestamp with time zone,
  "closed_by" uuid REFERENCES "app_users"("id") ON DELETE SET NULL,
  "expiry_notified_at" timestamp with time zone
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_challenges_tournament_status" ON "challenges" ("tournament_id", "status", "created_at");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "challenge_participants" (
  "challenge_id" uuid NOT NULL REFERENCES "challenges"("id") ON DELETE CASCADE,
  "player_id" uuid NOT NULL REFERENCES "app_users"("id") ON DELETE CASCADE,
  "side" varchar(1) NOT NULL,
  "response" text DEFAULT 'pending' NOT NULL,
  "responded_at" timestamp with time zone,
  "responded_by" uuid REFERENCES "app_users"("id") ON DELETE SET NULL,
  PRIMARY KEY ("challenge_id", "player_id")
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_challenge_participants_player" ON "challenge_participants" ("player_id");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "challenge_results" (
  "challenge_id" uuid PRIMARY KEY NOT NULL REFERENCES "challenges"("id") ON DELETE CASCADE,
  "stake_a" integer NOT NULL,
  "stake_b" integer NOT NULL,
  "win_probability_a" real NOT NULL,
  "wins_a" integer DEFAULT 0 NOT NULL,
  "wins_b" integer DEFAULT 0 NOT NULL,
  "winner_side" varchar(1),
  "decider_match_id" uuid REFERENCES "matches"("id") ON DELETE SET NULL,
  "shield_total" integer DEFAULT 0 NOT NULL,
  "decided_at" timestamp with time zone,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "matches" ADD COLUMN IF NOT EXISTS "challenge_id" uuid REFERENCES "challenges"("id") ON DELETE SET NULL;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_matches_challenge" ON "matches" ("challenge_id") WHERE "challenge_id" IS NOT NULL;
--> statement-breakpoint
ALTER TABLE "mmr_history" ADD COLUMN IF NOT EXISTS "challenge_delta" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "mmr_history" ADD COLUMN IF NOT EXISTS "shield_delta" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "mmr_animation_events" ADD COLUMN IF NOT EXISTS "challenge_delta" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "mmr_animation_events" ADD COLUMN IF NOT EXISTS "shield_delta" integer DEFAULT 0 NOT NULL;
--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "challenge_id" uuid REFERENCES "challenges"("id") ON DELETE CASCADE;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "notifications_challenge_idx" ON "notifications" ("challenge_id");
--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE IF NOT EXISTS 'CHALLENGE_RECEIVED';
--> statement-breakpoint
ALTER TYPE "public"."notification_type" ADD VALUE IF NOT EXISTS 'CHALLENGE_UPDATED';
