import { z } from "zod";
import { bracketRoundSchema } from "./bracket";
import { clientRankTierSchema } from "./ranked";

/** How far a player is in a bracket: the round they are in, or the one they went out in. */
export const bracketStageSchema = z
  .object({
    status: z.enum(["playing", "eliminated"]),
    round: bracketRoundSchema.pick({ roundName: true, roundNameKey: true, translationParams: true }),
  })
  .meta({ id: "BracketStage" });

export type BracketStage = z.infer<typeof bracketStageSchema>;

/**
 * What the home screen says on the card of a live tournament the player is in. Results
 * not yet seen come first: the tournament page reveals them with an animation, and a
 * "you are first" on the card would spoil it.
 */
export const tournamentHighlightSchema = z
  .object({
    tournamentId: z.string(),
    /** Matches whose rating change the player has not been shown yet (ranked only). */
    unseenMatches: z.number().int(),
    /**
     * Position among the active players, or of the player's team; null while unranked. In a
     * bracket, only the final and the bronze match give one.
     */
    rank: z.number().int().nullable(),
    /** Teams in the standings when teams are ranked; null when players are. */
    teamCount: z.number().int().nullable(),
    matchesPlayed: z.number().int(),
    losses: z.number().int(),
    /** Ranked only, once placed: the MMR the tier is read from, against the season's ladder. */
    mmr: z.number().nullable(),
    tiers: z.array(clientRankTierSchema),
    /** Brackets only, until the player has a final place. */
    bracketStage: bracketStageSchema.nullable(),
  })
  .meta({ id: "TournamentHighlight" });

export type TournamentHighlight = z.infer<typeof tournamentHighlightSchema>;

export const tournamentHighlightsResponseSchema = z
  .object({ highlights: z.array(tournamentHighlightSchema) })
  .meta({ id: "TournamentHighlights" });

export type TournamentHighlightsResponse = z.infer<typeof tournamentHighlightsResponseSchema>;
