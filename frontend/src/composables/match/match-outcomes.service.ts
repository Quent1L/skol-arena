import { tournamentApi } from '@/composables/tournament/tournament.api'
import type {
  OutcomeReason,
  OutcomeType,
  TournamentRulesetPayload,
} from '@skol-arena/shared/types/index'

/** What the result step offers: the outcome types and every reason they carry. */
export interface MatchOutcomeOptions {
  outcomeTypes: OutcomeType[]
  outcomeReasons: OutcomeReason[]
}

/**
 * Shapes a competition's ruleset snapshot into the options of the result step.
 *
 * The snapshot, not the live discipline, is the source: it is what every
 * calculation resolves a match's outcome against. Offering a type the snapshot
 * does not know — one added to the discipline after the competition opened —
 * would store a match that resolves to the neutral "Défaut" outcome.
 *
 * Archived types are left out, except the one the match already carries, so
 * editing an older match does not silently drop its outcome.
 */
export function rulesetOutcomeOptions(
  payload: TournamentRulesetPayload,
  currentOutcomeTypeId: string | null = null,
): MatchOutcomeOptions {
  const disciplineId = payload.discipline?.id ?? ''
  const offered = payload.outcomeTypes.filter(
    (outcome) => !outcome.archivedAt || outcome.id === currentOutcomeTypeId,
  )

  return {
    outcomeTypes: offered.map((outcome) => ({
      id: outcome.id,
      disciplineId,
      name: outcome.name,
      isDefault: outcome.isDefault,
      scoreCountsForMmr: outcome.scoreCountsForMmr,
      points: outcome.points,
      mmrMultiplier: outcome.mmrMultiplier,
      archivedAt: outcome.archivedAt ?? null,
    })),
    outcomeReasons: offered.flatMap((outcome) =>
      outcome.reasons.map((reason) => ({
        id: reason.id,
        name: reason.name,
        outcomeTypeId: outcome.id,
      })),
    ),
  }
}

export async function loadMatchOutcomeOptions(
  tournamentId: string,
  currentOutcomeTypeId: string | null = null,
): Promise<MatchOutcomeOptions> {
  const ruleset = await tournamentApi.getRuleset(tournamentId)
  return rulesetOutcomeOptions(ruleset.payload, currentOutcomeTypeId)
}
