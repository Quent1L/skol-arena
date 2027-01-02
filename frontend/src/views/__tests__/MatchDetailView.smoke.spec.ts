import { describe, it, expect, vi, afterEach } from 'vitest'
import { createI18n } from 'vue-i18n'
import { nextTick, ref } from 'vue'

import fr from '@/i18n/messages/fr.json'
import { mountWithPlugins } from '@/test-support/mount'
import type { ClientMatchDetail, MatchStatus } from '@skol-arena/shared/types/index'
// Static import: vi.mock calls are hoisted above it, and importing inside each test made
// the first one pay the module-resolution cost and blow the default timeout.
import MatchDetailView from '../MatchDetailView.vue'
import OverflowMenuButton from '@/components/OverflowMenuButton.vue'

const match = ref<ClientMatchDetail | null>(null)
const viewer = vi.hoisted(() => ({ role: 'player' }))
const restoreMatch = vi.hoisted(() => vi.fn())
const confirm = vi.hoisted(() => vi.fn())

vi.mock('vue-router', async () => {
  const actual = await vi.importActual<Record<string, unknown>>('vue-router')
  return {
    ...actual,
    useRoute: () => ({ params: { id: 'm-1' } }),
    useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  }
})

vi.mock('@/composables/match/match.service', () => ({
  useMatchService: () => ({
    getMatch: vi.fn(async () => match.value),
    respondToMatch: vi.fn(),
    finalizeMatch: vi.fn(),
    cancelMatch: vi.fn(),
    restoreMatch,
    subscribeToMatchUpdates: () => () => undefined,
  }),
}))

vi.mock('@/composables/match/match-message.service', () => ({
  useMatchMessageService: () => ({
    messages: ref([]),
    loading: ref(false),
    posting: ref(false),
    load: vi.fn(),
    post: vi.fn(),
    subscribe: () => () => undefined,
  }),
}))

vi.mock('@/composables/useAuth', () => ({
  useAuth: () => ({ appUser: ref({ id: 'p1', role: viewer.role, displayName: 'Toto' }) }),
}))

vi.mock('@/composables/useConfirmDialog', () => ({ useConfirmDialog: () => confirm }))

vi.mock('@/composables/ranked/ranked.service', () => ({
  useRankedService: () => ({ tiers: ref([]), loadTiers: vi.fn() }),
}))

vi.mock('@/composables/notification/notification.socket', () => ({
  onWsEvent: () => () => undefined,
}))

const markMatchRead = vi.fn(() => Promise.resolve())
vi.mock('@/composables/notification/notification.service', () => ({
  useNotificationService: () => ({ markMatchRead }),
}))

function makeMatch(status: MatchStatus, over: Partial<ClientMatchDetail> = {}): ClientMatchDetail {
  const side = (position: number, playerId: string, displayName: string) => ({
    position,
    score: position === 1 ? 3 : 1,
    pointsAwarded: 0,
    isWinner: position === 1,
    entryId: `e-${position}`,
    entryName: null,
    teamId: null,
    players: [{ id: playerId, displayName, shortName: displayName, effectivePointsAwarded: 3 }],
  })

  return {
    id: 'm-1',
    tournamentId: 't-1',
    status,
    playedAt: new Date('2026-06-01T14:00:00Z'),
    createdAt: new Date('2026-06-01T14:00:00Z'),
    createdBy: 'p2',
    confirmations: [],
    tournament: {
      id: 't-1',
      name: 'Coupe du Vendredi',
      mode: 'championship',
      teamMode: 'flex',
      scoreEnabled: true,
      status: 'ongoing',
    },
    sides: [side(1, 'p1', 'Toto'), side(2, 'p2', 'Titi')],
    result: { reportedBy: 'p2', reportedAt: new Date('2026-06-01T14:30:00Z') },
    ...over,
  } as ClientMatchDetail
}

async function mountView(detail: ClientMatchDetail) {
  match.value = detail
  const i18n = createI18n({ legacy: false, locale: 'fr', fallbackLocale: 'fr', messages: { fr } })
  const wrapper = mountWithPlugins(MatchDetailView, { global: { plugins: [i18n] } })
  await nextTick()
  await nextTick()
  await nextTick()
  return wrapper
}

describe('MatchDetailView (render smoke)', () => {
  it('renders the scoreboard of a finalized championship match', async () => {
    const wrapper = await mountView(
      makeMatch('finalized', {
        result: {
          reportedBy: 'p2',
          reportedAt: new Date('2026-06-01T14:30:00Z'),
          finalizedAt: new Date('2026-06-01T15:00:00Z'),
          finalizationReason: 'consensus',
        },
      } as Partial<ClientMatchDetail>),
    )

    const text = wrapper.text()
    // Opening the match settles its "added to a match" notification.
    expect(markMatchRead).toHaveBeenCalledWith('m-1')
    expect(text).toContain('Coupe du Vendredi')
    expect(text).toContain('Toto')
    expect(text).toContain('Titi')
    expect(text).toContain(fr.matchStatus.finalized)
    expect(text).toContain(fr.tournamentCard.mode.championship)
    // The meta strip stacks label over value, so the trailing colon baked into the
    // i18n string is stripped
    expect(fr.matchDetailView.matchDate).toMatch(/\s:\s*$/)
    expect(text).toContain(fr.matchDetailView.matchDate.replace(/\s*:\s*$/, ''))
    expect(text).not.toContain(fr.matchDetailView.matchDate)
    // Labels resolved rather than echoing raw i18n keys
    expect(text).not.toMatch(/matchDetailView\./)
  })

  it('lists the sides of a three-side match in finishing order', async () => {
    const base = makeMatch('finalized')
    const side = (position: number, rank: number, name: string) => ({
      ...base.sides[0],
      position,
      rank,
      score: 10 - rank,
      isWinner: rank === 1,
      entryId: `e-${position}`,
      players: [{ id: `p${position}`, displayName: name, shortName: name }],
    })
    const wrapper = await mountView(
      makeMatch('finalized', {
        sides: [side(1, 2, 'Toto'), side(2, 3, 'Titi'), side(3, 1, 'Tata')],
      }),
    )

    expect(wrapper.find('[data-testid="match-ranking"]').exists()).toBe(true)
    expect(wrapper.find('.col-span-2').exists()).toBe(false)
    const places = wrapper.findAll('[data-testid="match-ranking-place"]').map((p) => p.text())
    expect(places).toEqual(['1', '2', '3'])
    const rows = wrapper.findAll('[data-testid="match-ranking"] > li')
    expect(rows[0].text()).toContain('Tata')
    expect(rows[2].text()).toContain('Titi')
  })

  it('gives the score its own row on phones and the middle column from sm:', async () => {
    const wrapper = await mountView(makeMatch('reported'))

    const scoreBlock = wrapper.find('.col-span-2')
    expect(scoreBlock.exists()).toBe(true)
    expect(scoreBlock.classes()).toContain('order-first')
    expect(scoreBlock.classes()).toContain('sm:col-span-1')
    expect(scoreBlock.classes()).toContain('flex')
    expect(scoreBlock.classes()).not.toContain('hidden')
    expect(scoreBlock.text()).toContain('3')
  })

  it('falls back to VS when the tournament does not track scores', async () => {
    const wrapper = await mountView(
      makeMatch('scheduled', {
        tournament: {
          id: 't-1',
          name: 'Coupe du Vendredi',
          mode: 'championship',
          teamMode: 'flex',
          scoreEnabled: false,
          status: 'ongoing',
        },
      } as Partial<ClientMatchDetail>),
    )

    expect(wrapper.text()).toContain(fr.matchCard.vs)
    // A full-width row on a phone for two letters between two names it already
    // separates: the fallback earns the middle column, not a row of its own
    const vsBlock = wrapper.find('.col-span-2')
    expect(vsBlock.classes()).toContain('hidden')
    expect(vsBlock.classes()).toContain('sm:flex')
  })

  it('marks each player validation state in the scoreboard while a round is open', async () => {
    const wrapper = await mountView(
      makeMatch('reported', {
        confirmations: [
          {
            id: 'c-1',
            matchId: 'm-1',
            playerId: 'p2',
            isConfirmed: true,
            isContested: false,
            contestationReason: null,
            sidePosition: 2,
            isPostFinalization: false,
          },
        ],
      } as Partial<ClientMatchDetail>),
    )

    // One marker per participant, and only the reporter reads as accepted
    expect(wrapper.findAll('.side-panel .fa-circle-check')).toHaveLength(1)
    expect(wrapper.findAll('.side-panel .fa-hourglass-half')).toHaveLength(1)
    expect(wrapper.text()).toContain(fr.matchConfirmation.tagAccepted)
    expect(wrapper.text()).toContain(fr.matchConfirmation.tagPending)
    // The panel keeps the aggregate only
    expect(wrapper.text()).toContain('1/2')
  })

  it('reserves no room for validation markers once the match is settled', async () => {
    const wrapper = await mountView(
      makeMatch('finalized', {
        result: {
          reportedBy: 'p2',
          reportedAt: new Date('2026-06-01T14:30:00Z'),
          finalizedAt: new Date('2026-06-01T15:00:00Z'),
          finalizationReason: 'consensus',
        },
      } as Partial<ClientMatchDetail>),
    )

    expect(wrapper.findAll('.side-panel .fa-circle-check')).toHaveLength(0)
    expect(wrapper.findAll('.side-panel .fa-hourglass-half')).toHaveLength(0)
    expect(wrapper.text()).not.toContain(fr.matchConfirmation.tagPending)
  })

  it('names the declared winner on a reported match but withholds the points', async () => {
    const wrapper = await mountView(makeMatch('reported'))

    expect(wrapper.text()).toContain(fr.matchDetailView.declaredWinner)
    expect(wrapper.findAll('.crown')).toHaveLength(1)
    // The entry timestamp moved from MatchConfirmation to the meta strip
    expect(wrapper.text()).toContain(fr.matchDetailView.reportedAt.replace(/\s*:\s*$/, ''))
    // Points are only awarded at finalization, so no delta pill yet
    expect(wrapper.text()).not.toContain('+3')
  })

  it('swaps the declared-winner pill for the awarded points once finalized', async () => {
    const wrapper = await mountView(
      makeMatch('finalized', {
        result: {
          reportedBy: 'p2',
          reportedAt: new Date('2026-06-01T14:30:00Z'),
          finalizedAt: new Date('2026-06-01T15:00:00Z'),
          finalizationReason: 'consensus',
        },
      } as Partial<ClientMatchDetail>),
    )

    expect(wrapper.text()).not.toContain(fr.matchDetailView.declaredWinner)
    expect(wrapper.text()).toContain('+3')
  })

  it('shows no winner and no score on a scheduled match', async () => {
    const wrapper = await mountView(makeMatch('scheduled'))
    expect(wrapper.find('.col-span-2').text()).toBe(fr.matchCard.vs)

    expect(wrapper.text()).not.toContain(fr.matchDetailView.declaredWinner)
    expect(wrapper.findAll('.crown')).toHaveLength(0)
  })

  it('puts entering the result of a scheduled match in plain sight', async () => {
    const button = '[data-test="complete-match"]'
    const menuLabels = (w: Awaited<ReturnType<typeof mountView>>) =>
      w
        .findAllComponents(OverflowMenuButton)
        .flatMap((menu) => menu.props('items').map((item) => item.label))

    const scheduled = await mountView(makeMatch('scheduled'))
    expect(scheduled.find(button).text()).toContain(fr.matchDetailView.completeMatch)
    expect(menuLabels(scheduled)).not.toContain(fr.matchDetailView.completeMatch)

    const base = makeMatch('scheduled')
    const noOpponent = await mountView({ ...base, sides: base.sides.slice(0, 1) })
    expect(noOpponent.find(button).exists()).toBe(false)

    expect((await mountView(makeMatch('finalized'))).find(button).exists()).toBe(false)
  })

  it('shows the confirmation panel on a reported match a participant can answer', async () => {
    const wrapper = await mountView(makeMatch('reported'))

    expect(wrapper.text()).toContain(fr.matchConfirmation.slideToAccept)
    expect(wrapper.text()).toContain(fr.matchConfirmation.disputeBtn)
  })

  it('flags an open contestation in the meta strip', async () => {
    const wrapper = await mountView(
      makeMatch('finalized', {
        confirmations: [
          {
            id: 'conf-1',
            matchId: 'm-1',
            playerId: 'p1',
            isConfirmed: false,
            isContested: true,
            contestationReason: 'le score est faux',
            sidePosition: 1,
            isPostFinalization: true,
            createdAt: new Date(),
            updatedAt: new Date(),
            player: { id: 'p1', displayName: 'Toto' },
          },
        ],
      } as Partial<ClientMatchDetail>),
    )

    expect(wrapper.text()).toContain(fr.matchDetailView.postDisputedBy)
    expect(wrapper.text()).toContain('Toto')
  })
})

describe('MatchDetailView (finalized result correction)', () => {
  const HOUR = 60 * 60 * 1000
  const selfValidated = (hoursAgo: number, reportedBy = 'p1') =>
    makeMatch('finalized', {
      result: {
        reportedBy,
        reportedAt: new Date(Date.now() - hoursAgo * HOUR),
        finalizedAt: new Date(Date.now() - hoursAgo * HOUR),
        finalizationReason: 'trust_score',
      },
    } as Partial<ClientMatchDetail>)

  const actionLabels = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
    ((wrapper.vm as unknown as { actionItems: { label: string }[] }).actionItems ?? []).map(
      (i) => i.label,
    )

  it('offers the author to correct and cancel a result they just self-validated', async () => {
    const labels = actionLabels(await mountView(selfValidated(1)))
    expect(labels).toContain(fr.matchDetailView.correctResult)
    expect(labels).toContain(fr.matchDetailView.cancelMatch)
  })

  it('withdraws both once the author window has closed', async () => {
    const labels = actionLabels(await mountView(selfValidated(49)))
    expect(labels).not.toContain(fr.matchDetailView.correctResult)
    expect(labels).not.toContain(fr.matchDetailView.cancelMatch)
  })

  it('stays open past 48h while the opponent contests, not when the author contests themselves', async () => {
    const contested = (playerId: string) => {
      const m = selfValidated(60)
      m.confirmations = [{ playerId, isContested: true, isPostFinalization: true } as never]
      return m
    }
    expect(actionLabels(await mountView(contested('p2')))).toContain(
      fr.matchDetailView.correctResult,
    )
    expect(actionLabels(await mountView(contested('p1')))).not.toContain(
      fr.matchDetailView.correctResult,
    )
  })

  it('never offers it to the opponent', async () => {
    const labels = actionLabels(await mountView(selfValidated(1, 'p2')))
    expect(labels).not.toContain(fr.matchDetailView.correctResult)
  })

  describe('restore', () => {
    const finalizedThenCancelled = (mode = 'ranked') =>
      makeMatch('cancelled', {
        tournament: { ...makeMatch('cancelled').tournament, mode },
        result: {
          reportedBy: 'p2',
          reportedAt: new Date('2026-06-01T14:30:00Z'),
          finalizedAt: new Date('2026-06-01T15:00:00Z'),
        },
      } as Partial<ClientMatchDetail>)
    const restoreItem = (wrapper: Awaited<ReturnType<typeof mountView>>) =>
      (
        wrapper.vm as unknown as { actionItems: { label: string; command: () => unknown }[] }
      ).actionItems.find((i) => i.label === fr.matchDetailView.restoreMatch)

    afterEach(() => {
      viewer.role = 'player'
    })

    it('lets an organiser bring back a match cancelled after it was finalized', async () => {
      viewer.role = 'tournament_admin'
      confirm.mockResolvedValue(true)
      restoreMatch.mockResolvedValue({ id: 'm-1' })
      const wrapper = await mountView({ ...finalizedThenCancelled(), canManage: true })
      await restoreItem(wrapper)!.command()
      expect(restoreMatch).toHaveBeenCalledWith('m-1')
    })

    it('is not offered to a player, on a never-finalized match, or in a bracket', async () => {
      expect(restoreItem(await mountView(finalizedThenCancelled()))).toBeUndefined()
      viewer.role = 'tournament_admin'
      const managed = { canManage: true }
      expect(
        restoreItem(await mountView({ ...makeMatch('cancelled'), ...managed })),
      ).toBeUndefined()
      expect(
        restoreItem(await mountView({ ...finalizedThenCancelled('bracket'), ...managed })),
      ).toBeUndefined()
      // The account role alone is not enough: someone else runs this tournament.
      expect(restoreItem(await mountView(finalizedThenCancelled()))).toBeUndefined()
    })
  })
})
