-- A chained season's end date used to be the day it rolls over on, a day nobody plays: the
-- scheduler acts just past midnight UTC at its start. It is now the last day played, the same
-- inclusive meaning as the end date an admin types. Running chains are moved back one day.
--
-- Only rows still on the old convention are touched (end date = the UTC day of the scheduled
-- rollover), which keeps this idempotent and leaves alone a term clamped to "now" when the
-- automation was switched on after it had already elapsed.
UPDATE "tournaments" AS t
SET "end_date" = t."end_date" - 1
FROM "ranked_season_automations" AS a
WHERE a."tournament_id" = t."id"
  AND t."status" = 'ongoing'
  AND a."enabled"
  AND a."mode" = 'chain'
  AND a."next_season_id" IS NULL
  AND a."next_rollover_at" IS NOT NULL
  AND a."next_rollover_at" = (t."end_date"::timestamp AT TIME ZONE 'UTC')
  AND t."end_date" > t."start_date";
