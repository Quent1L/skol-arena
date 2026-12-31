import { describe, it, expect, vi } from 'vitest'
import { config, mount, RouterLinkStub } from '@vue/test-utils'
import type { ClientTournamentSummary } from '@skol-arena/shared/types/index'
import TournamentCard from '../TournamentCard.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())

config.global.stubs = { RouterLink: RouterLinkStub }

function makeSummary(over: Partial<ClientTournamentSummary> = {}): ClientTournamentSummary {
  return {
    id: 't1',
    name: 'Summer Cup',
    mode: 'championship',
    teamMode: 'flex',
    status: 'ongoing',
    startDate: new Date('2026-06-01'),
    endDate: new Date('2026-08-31'),
    participantCount: 12,
    isParticipant: false,
    ...over,
  } as ClientTournamentSummary
}

describe('TournamentCard', () => {
  it('shows name and mode, and no pill for an event simply under way', () => {
    const live = makeSummary({ endDate: new Date(Date.now() + 10 * 86_400_000) })
    const wrapper = mount(TournamentCard, { props: { tournament: live } })
    expect(wrapper.text()).toContain('Summer Cup')
    expect(wrapper.text()).toContain('tournamentCard.mode.championship')
    expect(wrapper.text()).not.toContain('tournamentCard.status.ongoing')
  })

  it('says an event past its last day is waiting to be closed', () => {
    const wrapper = mount(TournamentCard, {
      props: { tournament: makeSummary({ endDate: new Date(Date.now() - 86_400_000) }) },
    })
    expect(wrapper.text()).toContain('tournamentCard.status.overdue')
    expect(wrapper.text()).toContain('tournamentCard.viewResults')
    expect(wrapper.text()).not.toContain('tournamentCard.period.endingSoon')
  })

  it('keeps an event live through its whole last day', () => {
    const tournament = makeSummary({
      mode: 'ranked',
      endDate: new Date(2026, 11, 31),
    })
    vi.useFakeTimers({ now: new Date(2026, 11, 31, 14, 6) })
    try {
      const lastDay = mount(TournamentCard, { props: { tournament } })
      expect(lastDay.text()).not.toContain('tournamentCard.status.overdue')
      expect(lastDay.text()).toContain('tournamentCard.period.endingSoon')
      expect(lastDay.find('.progress-bar').exists()).toBe(true)

      vi.setSystemTime(new Date(2027, 0, 1, 0, 0))
      const dayAfter = mount(TournamentCard, { props: { tournament } })
      expect(dayAfter.text()).toContain('tournamentCard.status.overdue')
    } finally {
      vi.useRealTimers()
    }
  })

  it('visual accent depending on the mode', () => {
    const ranked = mount(TournamentCard, {
      props: { tournament: makeSummary({ mode: 'ranked' }) },
    })
    expect(ranked.classes()).toContain('mode-ranked')
  })

  it('shows the discipline when present', () => {
    const wrapper = mount(TournamentCard, {
      props: {
        tournament: makeSummary({ discipline: { id: 'd1', name: 'Babyfoot' } }),
      },
    })
    expect(wrapper.text()).toContain('Babyfoot')
  })

  it('links to its event, named by the title alone', () => {
    const wrapper = mount(TournamentCard, { props: { tournament: makeSummary() } })
    const link = wrapper.findComponent(RouterLinkStub)
    expect(link.props('to')).toBe('/tournaments/t1')
    expect(link.text()).toBe('Summer Cup')
  })

  it('links a ranked season to its season page', () => {
    const wrapper = mount(TournamentCard, {
      props: { tournament: makeSummary({ mode: 'ranked' }) },
    })
    expect(wrapper.findComponent(RouterLinkStub).props('to')).toBe('/ranked/t1')
  })

  it('drops the time bar once the event is over', () => {
    const wrapper = mount(TournamentCard, {
      props: { tournament: makeSummary({ status: 'finished' }) },
    })
    expect(wrapper.find('.progress-bar').exists()).toBe(false)
    expect(wrapper.text()).toContain('tournamentCard.status.finished')
  })

  it('shows the number of participants', () => {
    const wrapper = mount(TournamentCard, { props: { tournament: makeSummary() } })
    expect(wrapper.text()).toContain('tournamentCard.participants#12')
  })

  it('replaces the dates with the summary once finished', () => {
    const wrapper = mount(TournamentCard, {
      props: { tournament: makeSummary({ status: 'finished' }) },
    })
    expect(wrapper.text()).toContain('tournamentCard.viewResults')
    expect(wrapper.classes()).toContain('mode-finished')
  })

  it('marks participation only on the featured variant', () => {
    const tournament = makeSummary({ isParticipant: true })

    const plain = mount(TournamentCard, { props: { tournament } })
    expect(plain.text()).not.toContain('tournamentCard.youParticipate')

    const featured = mount(TournamentCard, { props: { tournament, variant: 'featured' } })
    expect(featured.text()).toContain('tournamentCard.youParticipate')
  })

  it('switches participation to past tense once the tournament is finished', () => {
    const wrapper = mount(TournamentCard, {
      props: {
        tournament: makeSummary({ isParticipant: true, status: 'finished' }),
        variant: 'featured',
      },
    })
    expect(wrapper.text()).toContain('tournamentCard.youParticipated')
  })

  describe('highlight on the player own events', () => {
    const live = makeSummary({ isParticipant: true, endDate: new Date(Date.now() + 9e8) })
    const line = (highlight: object) =>
      mount(TournamentCard, {
        props: {
          tournament: live,
          variant: 'featured',
          highlight: {
            tournamentId: 't1',
            unseenMatches: 0,
            rank: 4,
            teamCount: null,
            bracketStage: null,
            matchesPlayed: 5,
            losses: 2,
            mmr: null,
            tiers: [],
            ...highlight,
          },
        },
      })
        .find('[data-testid="participant-line"]')
        .text()

    it('announces unseen results before any place, not to spoil the reveal', () => {
      expect(line({ unseenMatches: 2, rank: 1, losses: 0 })).toBe(
        'tournamentCard.highlight.unseen#2',
      )
    })

    it('leads with the place, then says first, then unbeaten once it means something', () => {
      expect(line({ rank: 1 })).toContain('tournamentCard.highlight.first')
      expect(line({ losses: 0 })).toContain('tournamentCard.highlight.unbeaten#5')
      expect(line({ losses: 0, matchesPlayed: 2 })).toContain('tournamentCard.standing.played')
      expect(line({})).toMatch(/^4/)
      expect(line({ rank: null })).toBe('tournamentCard.standing.notRanked')
    })

    it('says the place is among the teams when teams are ranked', () => {
      expect(line({})).toContain('tournamentCard.standing.outOf')
      expect(line({})).not.toContain('outOfTeams')
      expect(line({ teamCount: 6 })).toContain('tournamentCard.standing.outOfTeams#6')
    })

    it('names the round of a bracket, or the one the player went out in', () => {
      const round = { roundName: 'Semi-finals', roundNameKey: null }
      const stage = (status: string) => line({ rank: null, bracketStage: { status, round } })
      expect(stage('playing')).toContain('Semi-finals')
      expect(stage('playing')).toContain('tournamentCard.stage.current')
      expect(stage('eliminated')).toContain('tournamentCard.stage.eliminated')
      expect(stage('eliminated')).toContain('Semi-finals')
    })

    it('leads a ranked card with the tier, the position under it', () => {
      const tier = (level: number, name: string, minMmr: number) => ({
        id: name,
        seasonId: 't1',
        level,
        name,
        percentile: 0,
        minMmr,
        subRanks: 1,
        calculatedAt: new Date(),
      })
      const text = line({ mmr: 1250, tiers: [tier(1, 'Bronze', 0), tier(2, 'Gold', 1200)] })
      expect(text).toMatch(/^Gold/)
      expect(text).toContain('4')
    })

    it('keeps the place as the final standing once the event is over', () => {
      const wrapper = mount(TournamentCard, {
        props: {
          tournament: makeSummary({ isParticipant: true, status: 'finished' }),
          variant: 'featured',
          highlight: {
            tournamentId: 't1',
            unseenMatches: 3,
            teamCount: null,
            bracketStage: null,
            rank: 2,
            matchesPlayed: 9,
            losses: 4,
            mmr: null,
            tiers: [],
          },
        },
      })
      const text = wrapper.find('[data-testid="participant-line"]').text()
      expect(text).toContain('tournamentCard.standing.final')
      expect(text).not.toContain('tournamentCard.highlight.unseen')
    })
  })
})
