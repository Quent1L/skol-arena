-- A challenge's terms are frozen when it is sent, not when the last player accepts: whoever
-- accepts later, after other matches, still accepts the terms they were shown.
ALTER TABLE "challenges" ADD COLUMN IF NOT EXISTS "stake_a" integer;
--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN IF NOT EXISTS "stake_b" integer;
--> statement-breakpoint
ALTER TABLE "challenges" ADD COLUMN IF NOT EXISTS "win_probability_a" real;
--> statement-breakpoint
-- Accepted challenges keep the terms they were settled on.
UPDATE "challenges" AS c
SET "stake_a" = r."stake_a", "stake_b" = r."stake_b", "win_probability_a" = r."win_probability_a"
FROM "challenge_results" AS r
WHERE r."challenge_id" = c."id" AND c."stake_a" IS NULL;
--> statement-breakpoint
-- Any other challenge predates the feature's release: an even split.
UPDATE "challenges"
SET "stake_a" = "stake" / 2, "stake_b" = "stake" - "stake" / 2, "win_probability_a" = 0.5
WHERE "stake_a" IS NULL;
--> statement-breakpoint
ALTER TABLE "challenges" ALTER COLUMN "stake_a" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "challenges" ALTER COLUMN "stake_b" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "challenges" ALTER COLUMN "win_probability_a" SET NOT NULL;
