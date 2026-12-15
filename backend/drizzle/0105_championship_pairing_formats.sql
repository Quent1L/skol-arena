-- Round robin and Swiss: a championship can now generate its matches round by round.
ALTER TABLE "championship_configs" ADD COLUMN IF NOT EXISTS "pairing_format" text DEFAULT 'free' NOT NULL;
--> statement-breakpoint
ALTER TABLE "championship_configs" ADD COLUMN IF NOT EXISTS "double_round_robin" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
ALTER TABLE "championship_configs" ADD COLUMN IF NOT EXISTS "swiss_rounds" integer;
--> statement-breakpoint
ALTER TABLE "championship_configs" ADD COLUMN IF NOT EXISTS "swiss_auto_advance" boolean DEFAULT false NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "championship_rounds" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tournament_id" uuid NOT NULL REFERENCES "tournaments"("id") ON DELETE cascade,
  "round_number" integer NOT NULL,
  "bye_entry_id" uuid REFERENCES "tournament_entries"("id") ON DELETE set null,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  CONSTRAINT "championship_rounds_tournament_id_round_number_unique" UNIQUE("tournament_id", "round_number")
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "championship_round_matches" (
  "match_id" uuid PRIMARY KEY NOT NULL REFERENCES "matches"("id") ON DELETE cascade,
  "round_id" uuid NOT NULL REFERENCES "championship_rounds"("id") ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "idx_championship_round_matches_round" ON "championship_round_matches" ("round_id");
