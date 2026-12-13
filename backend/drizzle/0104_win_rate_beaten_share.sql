-- The win rate is now the share of opposing sides beaten, so second out of four no longer
-- counts as zero. Standings, tournament stats and player stats cache the old rate; all three
-- are read-through, so dropping the rows only costs one recompute on the next read.
DELETE FROM "player_computed_data";

--> statement-breakpoint
DELETE FROM "computed_data" WHERE "key" IN ('stats', 'standings:official', 'standings:provisional');
