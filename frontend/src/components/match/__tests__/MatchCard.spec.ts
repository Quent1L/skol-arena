import { describe, it, expect, vi } from 'vitest'
import { RouterLinkStub } from '@vue/test-utils'
import type { ClientMatchCard } from '@skol-arena/shared/types/index'
import { mountWithUi } from '@/test-support/mount'
import MatchCard from '../MatchCard.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key, locale: { value: 'fr' } }),
}))

function side(position: number, rank: number | null, ids: string[], score = 0) {
  return {
    position,
    rank,
    score,
    isWinner: rank === 1,
    players: ids.map((id) => ({ id, displayName: id.toUpperCase(), shortName: id })),
  }
}

function card(
  sides: ClientMatchCard['sides'],
  over: Partial<ClientMatchCard> = {},
): ClientMatchCard {
  return {
    id: 'm1',
    playedAt: new Date('2026-06-01T10:00:00Z'),
    status: 'finalized',
    tournament: { id: 't1', name: 'Cup', mode: 'championship', scoreEnabled: true },
    sides,
    outcomeType: null,
    ...over,
  }
}

const threeWay = [side(1, 2, ['a'], 5), side(2, 1, ['b', 'c'], 9), side(3, 3, ['d'], 1)]

describe('MatchCard', () => {
  it('keeps the duel layout for two sides', () => {
    const wrapper = mountWithUi(MatchCard, {
      props: { entry: card([side(1, 1, ['a'], 3), side(2, 2, ['b'], 1)]) },
    })

    expect(wrapper.find('[data-testid="match-card-ranking"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('1v1')
  })

  it('shows no score before the match is played', () => {
    const entry = card([side(1, null, ['a']), side(2, null, ['b'])], { status: 'scheduled' })
    const wrapper = mountWithUi(MatchCard, { props: { entry } })

    const rows = wrapper.findAll('[data-testid="match-card-duel"] li')
    expect(rows.map((row) => row.text()).join()).not.toContain('0')
  })

  it('reads a duel as two scoreboard rows, my side first and the loser dimmed', () => {
    const wrapper = mountWithUi(MatchCard, {
      props: {
        entry: card([side(1, 1, ['a'], 10), side(2, 2, ['me'], 6)]),
        currentPlayerId: 'me',
      },
    })

    const rows = wrapper.findAll('[data-testid="match-card-duel"] li')
    expect(rows).toHaveLength(2)
    expect(rows[0]!.text()).toMatch(/ME\s*6$/)
    expect(rows[1]!.text()).toMatch(/A\s*10$/)
    expect(rows[0]!.find('.text-muted').exists()).toBe(true)
    expect(rows[1]!.find('.fa-trophy').exists()).toBe(true)
  })

  it('lists three sides by placement with their scores', () => {
    const wrapper = mountWithUi(MatchCard, { props: { entry: card(threeWay) } })

    const rows = wrapper.findAll('[data-testid="match-card-ranking"] li')
    expect(rows.map((r) => r.text().replace(/\s+/g, ' '))).toEqual([
      expect.stringContaining('B / C'),
      expect.stringContaining('A'),
      expect.stringContaining('D'),
    ])
    expect(rows[0].text()).toContain('9')
    expect(wrapper.text()).toContain('1v2v1')
  })

  it('reads a second place as a loss, whatever the MMR moved', () => {
    const wrapper = mountWithUi(MatchCard, {
      props: { entry: card(threeWay, { playerId: 'a', mmrDelta: 4 }), currentPlayerId: 'a' },
    })

    expect(wrapper.text()).toContain('matchCard.loss')
    // The player's own side leads the format badge
    expect(wrapper.text()).toContain('1v2v1')
  })

  it('reads a lone first place as a win', () => {
    const wrapper = mountWithUi(MatchCard, {
      props: { entry: card(threeWay, { playerId: 'b' }), currentPlayerId: 'b' },
    })

    expect(wrapper.text()).toContain('matchCard.win')
    expect(wrapper.text()).toContain('2v1v1')
  })

  it('links a challenge match to its challenge, and only that one', () => {
    const duel = [side(1, 1, ['a'], 3), side(2, 2, ['b'], 1)]
    const linked = mountWithUi(MatchCard, { props: { entry: card(duel, { challengeId: 'c1' }) } })
    const pill = linked
      .findAllComponents(RouterLinkStub)
      .find((link) => link.attributes('data-test') === 'match-card-challenge')!
    expect(pill.props('to')).toEqual({
      name: 'challenge-detail',
      params: { id: 't1', challengeId: 'c1' },
    })

    const plain = mountWithUi(MatchCard, { props: { entry: card(duel) } })
    expect(plain.find('[data-test="match-card-challenge"]').exists()).toBe(false)
  })

  describe('MVP', () => {
    const withMvp = (ids: string[], mvpIds: string[], teamName?: string) => {
      const base = side(1, 1, ids)
      const players = base.players.map((p) => ({ ...p, isMvp: mvpIds.includes(p.id) }))
      return { ...base, players, ...(teamName && { teamName }) }
    }
    const badgesOf = (mvpSide: ClientMatchCard['sides'][number]) =>
      mountWithUi(MatchCard, {
        props: { entry: card([mvpSide, side(2, 2, ['x', 'y'])]) },
      }).findAll('[data-testid="mvp-badge"]')

    it('puts the medal right after the name of each MVP', () => {
      const badges = badgesOf(withMvp(['a', 'b', 'c'], ['a', 'c']))
      expect(badges.map((b) => b.element.previousElementSibling?.textContent)).toEqual(['A', 'C'])
    })

    it.each([
      ['a named team', ['a', 'b'], 'Eagles'],
      ['a large side', ['a', 'b', 'c', 'd'], undefined],
    ])('spells the MVP out next to %s', (_, ids, teamName) => {
      const badges = badgesOf(withMvp(ids, ['b'], teamName))
      expect(badges.map((b) => b.element.nextElementSibling?.textContent)).toEqual(['B'])
    })
  })

  /**
   * Regression guard: points are recorded for every competition format, so a ranked card
   * showed a championship star pill next to its MMR pill.
   */
  describe('player deltas', () => {
    const mountDeltas = (mode: string, currentPlayerId?: string, mmrDelta = 18) =>
      mountWithUi(MatchCard, {
        props: {
          entry: card([side(1, 1, ['a'], 3), side(2, 2, ['b'], 1)], {
            tournament: { id: 't1', name: 'Cup', mode, scoreEnabled: true },
            playerId: 'a',
            mmrDelta,
            pointsDelta: 3,
          }),
          currentPlayerId,
        },
      })

    it.each([
      ['ranked', 'a', true, false],
      ['championship', 'a', false, true],
      ['bracket', 'a', false, false],
      ['ranked', undefined, false, false],
    ])('in %s for viewer %s: MMR %s, points %s', (mode, viewer, mmr, points) => {
      const wrapper = mountDeltas(mode, viewer)
      expect(wrapper.find('[data-testid="mmr-delta"]').exists()).toBe(mmr)
      expect(wrapper.find('[data-testid="points-delta"]').exists()).toBe(points)
    })

    it('reads the ranked outcome from the MMR delta, not from points', () => {
      expect(mountDeltas('ranked', 'a', -40).text()).toContain('matchCard.loss')
    })
  })
})
