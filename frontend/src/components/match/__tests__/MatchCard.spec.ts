import { describe, it, expect, vi } from 'vitest'
import { mountWithPlugins } from '@/test-support/mount'
import MatchCard from '../MatchCard.vue'
import type { ClientMatchCard } from '@skol-arena/shared/types/index'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/components/PlayerAvatarStack.vue', () => ({ default: { template: '<div />' } }))

const me = { id: 'p1', displayName: 'Quentin', shortName: 'QL' }
const opponent = { id: 'p2', displayName: 'Mateo', shortName: 'MB' }

function card(mode: string, deltas: Partial<ClientMatchCard> = {}): ClientMatchCard {
  return {
    id: 'm1',
    playedAt: new Date('2026-12-03T13:30:00Z'),
    status: 'finalized',
    tournament: { id: 't1', name: 'Season', mode, scoreEnabled: false },
    sides: [
      { position: 1, score: null, isWinner: true, players: [me] },
      { position: 2, score: null, isWinner: false, players: [opponent] },
    ],
    outcomeType: null,
    playerId: me.id,
    mmrDelta: 18,
    pointsDelta: 3,
    ...deltas,
  }
}

function mountCard(entry: ClientMatchCard, { asViewer = true } = {}) {
  const currentPlayerId = asViewer ? me.id : undefined
  const wrapper = mountWithPlugins(MatchCard, { props: { entry, currentPlayerId } })
  return {
    points: wrapper.find('[data-testid="points-delta"]'),
    mmr: wrapper.find('[data-testid="mmr-delta"]'),
  }
}

/**
 * Regression guard: points are recorded for every competition format, so a ranked match
 * card showed a championship star pill next to its MMR pill. Each format shows its own
 * scale only, even when the payload carries both deltas.
 */
describe('MatchCard player deltas', () => {
  it('shows only the MMR delta in a ranked competition', () => {
    const { points, mmr } = mountCard(card('ranked'))

    expect(points.exists()).toBe(false)
    expect(mmr.exists()).toBe(true)
    expect(mmr.text()).toContain('+18')
  })

  it('shows only the points delta in a championship', () => {
    const { points, mmr } = mountCard(card('championship'))

    expect(mmr.exists()).toBe(false)
    expect(points.exists()).toBe(true)
    expect(points.text()).toContain('+3')
  })

  it('shows neither delta in a bracket', () => {
    const { points, mmr } = mountCard(card('bracket'))

    expect(points.exists()).toBe(false)
    expect(mmr.exists()).toBe(false)
  })

  it('shows no delta without a current player', () => {
    const { points, mmr } = mountCard(card('ranked'), { asViewer: false })

    expect(points.exists()).toBe(false)
    expect(mmr.exists()).toBe(false)
  })

  it('reads the ranked outcome from the MMR delta, not from points', () => {
    const entry = card('ranked', { mmrDelta: -40, pointsDelta: 3 })
    const wrapper = mountWithPlugins(MatchCard, { props: { entry, currentPlayerId: me.id } })

    expect(wrapper.text()).toContain('matchCard.loss')
  })
})
