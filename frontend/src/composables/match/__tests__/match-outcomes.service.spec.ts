import { describe, it, expect, vi } from 'vitest'
import type { TournamentRulesetPayload } from '@skol-arena/shared/types/index'
import { loadMatchOutcomeOptions, rulesetOutcomeOptions } from '../match-outcomes.service'

const getRuleset = vi.fn()
vi.mock('@/composables/tournament/tournament.api', () => ({
  tournamentApi: { getRuleset: (...a: unknown[]) => getRuleset(...a) },
}))

const payload: TournamentRulesetPayload = {
  discipline: { id: 'd1', name: 'Billard', teamInteractionMode: 'COLLABORATIVE' },
  outcomeTypes: [
    {
      id: 'ot-normal',
      name: 'Fin normale',
      points: 3,
      mmrMultiplier: 1,
      scoreCountsForMmr: true,
      isDefault: true,
      archivedAt: null,
      reasons: [],
    },
    {
      id: 'ot-double',
      name: 'Quitte ou double',
      points: 8,
      mmrMultiplier: 2,
      scoreCountsForMmr: true,
      isDefault: false,
      archivedAt: null,
      reasons: [{ id: 'r1', name: 'Pari accepté' }],
    },
    {
      id: 'ot-old',
      name: 'Ancien',
      points: 1,
      mmrMultiplier: 1,
      scoreCountsForMmr: true,
      isDefault: false,
      archivedAt: '2026-10-01T00:00:00.000Z',
      reasons: [{ id: 'r2', name: 'Obsolète' }],
    },
  ],
}

describe('rulesetOutcomeOptions', () => {
  it('offers the snapshot types with their multiplier and points, not the live ones', () => {
    const { outcomeTypes } = rulesetOutcomeOptions(payload)

    expect(outcomeTypes.map((t) => t.id)).toEqual(['ot-normal', 'ot-double'])
    expect(outcomeTypes[1]).toMatchObject({ disciplineId: 'd1', mmrMultiplier: 2, points: 8 })
  })

  it('flattens the reasons, each tied to its type', () => {
    expect(rulesetOutcomeOptions(payload).outcomeReasons).toEqual([
      { id: 'r1', name: 'Pari accepté', outcomeTypeId: 'ot-double' },
    ])
  })

  it('keeps an archived type, with its reasons, when the match already carries it', () => {
    const options = rulesetOutcomeOptions(payload, 'ot-old')

    expect(options.outcomeTypes.map((t) => t.id)).toContain('ot-old')
    expect(options.outcomeReasons.map((r) => r.id)).toContain('r2')
  })

  it('offers nothing when the competition has no discipline and no outcome', () => {
    expect(rulesetOutcomeOptions({ discipline: null, outcomeTypes: [] })).toEqual({
      outcomeTypes: [],
      outcomeReasons: [],
    })
  })
})

describe('loadMatchOutcomeOptions', () => {
  it("reads the competition's ruleset", async () => {
    getRuleset.mockResolvedValue({ payload, version: 1, appliedAt: '2026-09-07T00:00:00.000Z' })

    const options = await loadMatchOutcomeOptions('t1')

    expect(getRuleset).toHaveBeenCalledWith('t1')
    expect(options.outcomeTypes).toHaveLength(2)
  })
})
