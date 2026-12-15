import { z } from "zod";
import { matchModelSchema } from "./match";
import type { ClientMatchModel } from "./match";
import { tournamentEntryModelSchema } from "./entry";

// ============================================
// Rounds of a generated championship (round robin, Swiss)
// ============================================

/** One round: its matches and the entry sitting it out, when the count is odd. */
export const championshipRoundSchema = z
  .object({
    id: z.uuid(),
    roundNumber: z.number().int().min(1),
    byeEntry: tournamentEntryModelSchema.nullable(),
    matches: z.array(matchModelSchema),
  })
  .meta({ id: "ChampionshipRound" });

export type ChampionshipRound = z.infer<typeof championshipRoundSchema>;

/** Everything GET /tournaments/:id/rounds returns. */
export const championshipRoundsResponseSchema = z
  .object({
    rounds: z.array(championshipRoundSchema),
    /** Total rounds planned: the whole schedule (round robin), the configured count (Swiss). */
    plannedRounds: z.number().int().min(0),
    /** Whether the next round can be drawn now (Swiss) or the schedule generated (both). */
    canGenerate: z.boolean(),
    /** Whether the rounds can still be wiped: no result entered yet. */
    canReset: z.boolean(),
  })
  .meta({ id: "ChampionshipRounds" });

export type ChampionshipRoundsResponse = z.infer<typeof championshipRoundsResponseSchema>;

export interface ClientChampionshipRound extends Omit<ChampionshipRound, "matches" | "byeEntry"> {
  byeEntry: ChampionshipRound["byeEntry"];
  matches: ClientMatchModel[];
}

export interface ClientChampionshipRoundsResponse extends Omit<ChampionshipRoundsResponse, "rounds"> {
  rounds: ClientChampionshipRound[];
}
