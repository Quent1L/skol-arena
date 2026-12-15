import { describe, expect, it, vi, beforeEach } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { mountWithUi } from '@/test-support/mount'
import { makeTournament } from '@/test-support/factories'
import TournamentRoundsTab from '../TournamentRoundsTab.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key}:${JSON.stringify(params)}` : key,
    locale: { value: 'fr' },
  }),
  createI18n: () => ({ global: { t: (key: string) => key }, install: () => {} }),
}))
vi.mock('vue-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-router')>()),
  useRouter: () => ({ push: vi.fn() }),
}))

const store = reactive({
  tournamentId: 't1',
  canManageTournament: true,
  matchesRefreshKey: 0,
  tournament: makeTournament({
    championshipConfig: {
      maxMatchesPerPlayer: 10,
      maxTimesWithSamePartner: 2,
      maxTimesWithSameOpponent: 2,
      pairingFormat: 'swiss',
      doubleRoundRobin: false,
      swissRounds: null,
      swissAutoAdvance: false,
    },
  }),
})
vi.mock('@/stores/tournamentDetail.store', () => ({ useTournamentDetailStore: () => store }))

const api = vi.hoisted(() => ({ list: vi.fn(), generate: vi.fn(), reset: vi.fn() }))
vi.mock('@/composables/championship-round/championship-round.api', () => ({
  championshipRoundApi: api,
}))

const entry = (id: string, name: string) => ({
  id,
  tournamentId: 't1',
  entryType: 'PLAYER',
  players: [{ playerId: `p-${id}`, player: { id: `p-${id}`, displayName: name, shortName: name } }],
})

const oneRound = {
  plannedRounds: 3,
  canGenerate: true,
  canReset: true,
  rounds: [
    {
      id: 'r1',
      roundNumber: 1,
      byeEntry: entry('e3', 'Carol'),
      matches: [
        {
          id: 'm1',
          status: 'scheduled',
          sides: [
            { entryId: 'e1', position: 1, score: 0, entry: entry('e1', 'Alice') },
            { entryId: 'e2', position: 2, score: 0, entry: entry('e2', 'Bob') },
          ],
        },
      ],
    },
  ],
}

describe('TournamentRoundsTab', () => {
  beforeEach(() => {
    api.list.mockReset().mockResolvedValue(oneRound)
    api.generate.mockReset().mockResolvedValue(oneRound)
  })

  it('lists each round with its matches and its bye', async () => {
    const wrapper = mountWithUi(TournamentRoundsTab)
    await flushPromises()
    const round = wrapper.find('[data-test="round-1"]')
    expect(round.text()).toContain('Alice')
    expect(round.text()).toContain('Bob')
    expect(round.text()).toContain('championshipRounds.bye:{"name":"Carol"}')
  })

  it('offers the next Swiss round to the organiser', async () => {
    const wrapper = mountWithUi(TournamentRoundsTab)
    await flushPromises()
    const button = wrapper.find('[data-test="rounds-generate"]')
    expect(button.text()).toBe('championshipRounds.nextRound')
    await button.trigger('click')
    await flushPromises()
    expect(api.generate).toHaveBeenCalledWith('t1')
  })

  it('hides the draw from a player', async () => {
    store.canManageTournament = false
    const wrapper = mountWithUi(TournamentRoundsTab)
    await flushPromises()
    expect(wrapper.find('[data-test="rounds-generate"]').exists()).toBe(false)
    store.canManageTournament = true
  })
})
