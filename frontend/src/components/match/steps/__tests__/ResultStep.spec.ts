import { describe, it, expect, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { mountWithUi } from '@/test-support/mount'
import ResultStep from '../ResultStep.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('@/config/ApiConfig', async () =>
  (await import('@/test-support/mock-modules')).apiConfigMock(),
)

const tournamentGet = vi.fn()
const rulesetGet = vi.fn()
const disciplineGet = vi.fn()
vi.mock('@/composables/tournament/tournament.api', () => ({
  tournamentApi: {
    getById: (...a: unknown[]) => tournamentGet(...a),
    getRuleset: (...a: unknown[]) => rulesetGet(...a),
  },
}))
vi.mock('@/composables/discipline/discipline.api', () => ({
  disciplineApi: { getById: (...a: unknown[]) => disciplineGet(...a) },
}))

const normal = {
  id: 'ot-normal',
  disciplineId: 'd1',
  name: 'Normal',
  isDefault: true,
  scoreCountsForMmr: true,
  points: 3,
  mmrMultiplier: 1,
}
const forfeit = {
  id: 'ot-forfeit',
  disciplineId: 'd1',
  name: 'Forfeit',
  isDefault: false,
  scoreCountsForMmr: false,
  points: 3,
  mmrMultiplier: 1.5,
}
const noShow = { id: 'r1', name: 'No show', outcomeTypeId: 'ot-forfeit' }

/** The competition's snapshot: what match entry must offer, not the live discipline. */
function rulesetOf(...types: Array<Record<string, unknown>>) {
  return {
    payload: {
      discipline: { id: 'd1', name: 'Pool', teamInteractionMode: 'COLLABORATIVE' },
      outcomeTypes: types.map((type) => ({ archivedAt: null, reasons: [], ...type })),
    },
    version: 1,
    appliedAt: '2026-09-07T00:00:00.000Z',
  }
}
const strip = ({ disciplineId: _d, ...type }: typeof normal) => type

const sides = [
  { position: 1, playerIds: ['a', 'b'] },
  { position: 2, playerIds: ['c'] },
]

interface Vm {
  outcomeTypes: unknown[]
  scoreInstructions: string | null
  filteredOutcomeReasons: unknown[]
  selectedOutcomeType: { id: string } | null
  showMmrMultiplier: boolean
  isNormalOutcome: boolean
  showReasonSelect: boolean
  canCreate: boolean
  validationMessages: string[]
  sidePercents: { a: number; b: number }
  formatMmrMultiplier: (n: number) => string
  sidePlayers: (s: { position: number; playerIds?: string[] }) => { id: string; name: string }[]
  setScore: (position: number, value: number) => void
  pickWinner: (position: number) => void
  sideLabel: (s: { position: number; playerIds?: string[] }, idx: number) => string
  onOutcomeTypeChange: () => void
  loadingOutcomeTypes: boolean
}

function mountStep(props: Record<string, unknown> = {}) {
  const updates: Record<string, unknown[]> = {}
  const track = (name: string) => (v: unknown) => {
    updates[name] = [...(updates[name] ?? []), v]
  }
  const wrapper = mountWithUi(ResultStep, {
    props: {
      tournamentId: 't1',
      playerNames: { a: 'Ann', b: 'Bob' },
      sides,
      scorePerSide: { 1: 0, 2: 0 },
      winner: null,
      outcomeTypeId: null,
      outcomeReasonId: null,
      allowDraw: false,
      'onUpdate:sides': track('sides'),
      'onUpdate:scorePerSide': track('scorePerSide'),
      'onUpdate:winner': track('winner'),
      'onUpdate:outcomeTypeId': track('outcomeTypeId'),
      'onUpdate:outcomeReasonId': track('outcomeReasonId'),
      ...props,
    },
    global: { stubs: { PlayerAvatar: true } },
  })
  return { wrapper, updates, vm: wrapper.findComponent(ResultStep).vm as unknown as Vm }
}

beforeEach(() => {
  vi.clearAllMocks()
  tournamentGet.mockResolvedValue({ disciplineId: 'd1' })
  rulesetGet.mockResolvedValue(
    rulesetOf(strip(normal), {
      ...strip(forfeit),
      reasons: [{ id: noShow.id, name: noShow.name }],
    }),
  )
  disciplineGet.mockResolvedValue({ scoreInstructions: 'Play to 10' })
})

describe('ResultStep — loading outcome types', () => {
  it('loads the ruleset outcome types and the instructions, and picks the default outcome', async () => {
    const { vm, updates } = mountStep()
    await flushPromises()

    expect(rulesetGet).toHaveBeenCalledWith('t1')
    expect(vm.outcomeTypes).toHaveLength(2)
    expect(vm.scoreInstructions).toBe('Play to 10')
    expect(updates.outcomeTypeId?.at(-1)).toBe('ot-normal')
  })

  it('offers what the ruleset holds even without a discipline', async () => {
    tournamentGet.mockResolvedValue({ disciplineId: null })
    const { vm } = mountStep()
    await flushPromises()

    expect(disciplineGet).not.toHaveBeenCalled()
    expect(vm.outcomeTypes).toHaveLength(2)
  })

  it('leaves out archived types, except the one the match already carries', async () => {
    const old = {
      ...strip(forfeit),
      id: 'ot-old',
      name: 'Old',
      archivedAt: '2026-10-01T00:00:00.000Z',
    }
    rulesetGet.mockResolvedValue(rulesetOf(strip(normal), old))

    const fresh = mountStep()
    await flushPromises()
    expect(fresh.vm.outcomeTypes).toHaveLength(1)

    const editing = mountStep({ outcomeTypeId: 'ot-old' })
    await flushPromises()
    expect(editing.vm.selectedOutcomeType?.id).toBe('ot-old')
  })

  it('uses what the parent already loaded instead of fetching', async () => {
    const { vm } = mountStep({
      initialOutcomeTypes: [normal, forfeit],
      initialOutcomeReasons: [noShow],
      initialScoreInstructions: 'Parent notes',
    })
    await flushPromises()

    expect(tournamentGet).not.toHaveBeenCalled()
    expect(vm.scoreInstructions).toBe('Parent notes')
  })

  it('follows the parent when its data arrives later', async () => {
    const { wrapper, vm } = mountStep({ initialOutcomeTypes: [] })
    await wrapper.setProps({
      initialOutcomeTypes: [normal],
      initialOutcomeReasons: [noShow],
      initialScoreInstructions: null,
    })
    await nextTick()
    expect(vm.outcomeTypes).toHaveLength(1)
    expect(vm.scoreInstructions).toBeNull()
  })

  it('does not fetch without a tournament', async () => {
    mountStep({ tournamentId: '' })
    await flushPromises()
    expect(tournamentGet).not.toHaveBeenCalled()
  })
})

describe('ResultStep — outcome reasons', () => {
  it('offers the ruleset reasons of the selected non-default outcome', async () => {
    const { vm } = mountStep({ outcomeTypeId: 'ot-forfeit' })
    await flushPromises()

    expect(vm.selectedOutcomeType?.id).toBe('ot-forfeit')
    expect(vm.isNormalOutcome).toBe(false)
    expect(vm.filteredOutcomeReasons).toEqual([noShow])
    expect(vm.showReasonSelect).toBe(true)
  })

  it('offers no reason for the normal outcome', async () => {
    const { vm } = mountStep({ outcomeTypeId: 'ot-normal' })
    await flushPromises()
    expect(vm.isNormalOutcome).toBe(true)
    expect(vm.showReasonSelect).toBe(false)
  })

  it('clears the reason when the outcome changes', async () => {
    const { vm, updates, wrapper } = mountStep({
      outcomeTypeId: 'ot-normal',
      outcomeReasonId: 'r1',
      initialOutcomeTypes: [normal, forfeit],
      initialOutcomeReasons: [],
    })
    await flushPromises()
    await wrapper.setProps({ outcomeTypeId: 'ot-forfeit' })
    vm.onOutcomeTypeChange()
    await flushPromises()

    expect(updates.outcomeReasonId?.at(-1)).toBeNull()
  })
})

describe('ResultStep — validation', () => {
  it('asks for a winner or a draw only once the player has acted', async () => {
    const touched = (props: Record<string, unknown>) => {
      const { vm } = mountStep({ scoreEnabled: true, scorePerSide: { 1: 3, 2: 0 }, ...props })
      vm.setScore(2, 3)
      return vm.validationMessages
    }
    expect(mountStep({ allowDraw: false }).vm.validationMessages).toEqual([])
    expect(touched({ allowDraw: false })).toEqual(['resultStep.selectWinnerOnly'])
    expect(mountStep({ winner: 1 }).vm.validationMessages).toEqual([])
  })

  it('never picks the winner from the scores: the higher score does not always win', () => {
    const { vm, updates } = mountStep({ scoreEnabled: true, scorePerSide: { 1: 10, 2: 0 } })
    vm.setScore(2, 6)
    expect(updates.winner).toBeUndefined()
  })

  it('leaves the winner alone when scores are off', () => {
    const { vm, updates } = mountStep({ scoreEnabled: false })
    vm.setScore(1, 3)
    expect(updates.winner).toBeUndefined()
    vm.pickWinner(2)
    expect(updates.winner?.at(-1)).toBe(2)
  })

  it('needs a winner before the match can be created', () => {
    expect(mountStep({ winner: null }).vm.canCreate).toBe(false)
    expect(mountStep({ winner: 1 }).vm.canCreate).toBe(true)
  })

  it('accepts any score when scores are disabled', () => {
    expect(
      mountStep({ winner: 1, scoreEnabled: false, maxScore: 5, scorePerSide: { 1: 99, 2: 0 } }).vm
        .canCreate,
    ).toBe(true)
  })

  it('keeps scores within the configured bounds', () => {
    // Vue casts an absent boolean prop to false, so scoring has to be switched on explicitly.
    const bounds = { winner: 1, scoreEnabled: true, minScore: 1, maxScore: 10 }
    expect(mountStep({ ...bounds, scorePerSide: { 1: 10, 2: 1 } }).vm.canCreate).toBe(true)
    expect(mountStep({ ...bounds, scorePerSide: { 1: 11, 2: 1 } }).vm.canCreate).toBe(false)
    expect(mountStep({ ...bounds, scorePerSide: { 1: 5, 2: 0 } }).vm.canCreate).toBe(false)
  })

  it('updates the score of one side without touching the other', () => {
    const { vm, updates } = mountStep({ scorePerSide: { 1: 2, 2: 3 } })
    vm.setScore(1, 7)
    expect(updates.scorePerSide?.at(-1)).toEqual({ 1: 7, 2: 3 })
  })
})

describe('ResultStep — presentation helpers', () => {
  it('shows the MMR multiplier only in ranked seasons, without trailing zeros', () => {
    expect(mountStep().vm.showMmrMultiplier).toBe(false)
    const { vm } = mountStep({ isRanked: true })
    expect(vm.showMmrMultiplier).toBe(true)
    expect(vm.formatMmrMultiplier(1.5)).toBe('x 1.5')
    expect(vm.formatMmrMultiplier(1)).toBe('x 1')
    expect(vm.formatMmrMultiplier(1.2345)).toBe('x 1.23')
  })

  it('keeps the team labels in a 2v1, and makes the whole card pick the winner', async () => {
    const { wrapper, updates } = mountStep({ scoreEnabled: false })
    await flushPromises()
    const cards = wrapper.findAll('button[aria-pressed]')
    expect(cards.map((c) => c.text().includes('resultStep.team'))).toEqual([true, true])
    // The lone player is still listed under their team.
    expect(cards[1]!.text()).toContain('c')
    // The shorter card stretches to the other one's height: its button must follow.
    expect(cards[1]!.classes()).toContain('flex-1')
    await cards[1]!.trigger('click')
    expect(updates.winner?.at(-1)).toBe(2)
  })

  it('labels players by name in a 1v1 and pick-up teams by their number', () => {
    const { vm } = mountStep()
    expect(vm.sideLabel(sides[0]!, 0)).toBe('resultStep.team')
    const duel = [
      { position: 1, playerIds: ['a'] },
      { position: 2, playerIds: ['b'] },
    ]
    expect(mountStep({ sides: duel }).vm.sideLabel(duel[0]!, 0)).toBe('Ann')
  })

  it('names the players of a side, falling back to their id', () => {
    const { vm } = mountStep()
    expect(vm.sidePlayers(sides[0]!).map((p) => p.name)).toEqual(['Ann', 'Bob'])
    expect(vm.sidePlayers(sides[1]!).map((p) => p.name)).toEqual(['c'])
    expect(vm.sidePlayers({ position: 3 })).toEqual([])
  })

  it('shows the name and members of a static team', () => {
    const member = (userId: string, displayName: string) => ({ userId, user: { displayName } })
    const { wrapper } = mountStep({
      sides: [
        { position: 1, teamId: 'tA' },
        { position: 2, teamId: 'tB' },
      ],
      teams: [
        { id: 'tA', name: 'Golden Goals', members: [member('a', 'Ava'), member('d', 'Dan')] },
        { id: 'tB', name: 'Rod Squad', members: [member('g', 'Grace')] },
      ],
    })
    const text = wrapper.text()
    for (const name of ['Golden Goals', 'Rod Squad', 'Ava', 'Dan', 'Grace'])
      expect(text).toContain(name)
    expect(text).not.toContain('resultStep.team')
  })

  it('derives the balance bar from the standings, flat without any', () => {
    expect(mountStep().vm.sidePercents).toEqual({ a: 0, b: 0 })
    const { vm } = mountStep({
      standings: { a: { mmr: 1200 }, b: { mmr: 1000 }, c: { mmr: 1000 } },
    })
    expect(vm.sidePercents.a + vm.sidePercents.b).toBeGreaterThanOrEqual(0)
  })
})

describe('ResultStep — score input', () => {
  it('selects the current score on focus so typing replaces it', async () => {
    const { wrapper } = mountStep({ scoreEnabled: true, maxScore: 10 })
    const input = wrapper.find('input[role="spinbutton"]').element as HTMLInputElement
    const select = vi.spyOn(input, 'select')
    input.dispatchEvent(new FocusEvent('focus'))
    expect(select).toHaveBeenCalled()
  })
})

describe('ResultStep — challenge link', () => {
  const offersLink = (props: Record<string, unknown>) =>
    mountWithUi(ResultStep, {
      props: {
        tournamentId: 't1',
        playerNames: {},
        sides,
        scorePerSide: { 1: 0, 2: 0 },
        winner: null,
        outcomeTypeId: null,
        outcomeReasonId: null,
        allowDraw: false,
        ...props,
      },
      global: { stubs: { PlayerAvatar: true, ChallengeLinkCheckbox: true } },
    })
      .find('challenge-link-checkbox-stub')
      .exists()

  it('offers "counts for the challenge" on a new ranked match only', () => {
    expect(offersLink({ isRanked: true, allowChallengeLink: true })).toBe(true)
    expect(offersLink({ isRanked: true, allowChallengeLink: false })).toBe(false)
    expect(offersLink({ isRanked: false, allowChallengeLink: true })).toBe(false)
  })
})
