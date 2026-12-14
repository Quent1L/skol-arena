import { describe, it, expect, vi } from 'vitest'
import { mountWithPlugins } from '@/test-support/mount'
import ChallengeSeriesProgress from '../ChallengeSeriesProgress.vue'

vi.mock('vue-i18n', async () => (await import('@/test-support/mock-modules')).i18nEchoMock())

const mount = (myWins: number, opponentWins: number) =>
  mountWithPlugins(ChallengeSeriesProgress, {
    props: {
      series: { challengeId: 'c1', format: 'bo3', myWins, opponentWins, winsToDecide: 2 },
    },
  })
const outcome = (wrapper: ReturnType<typeof mount>) =>
  wrapper.find('[data-test="challenge-series-outcome"]').text()

describe('ChallengeSeriesProgress', () => {
  it('shows the wins as dots and the wins still needed', () => {
    const wrapper = mount(1, 0)
    expect(wrapper.findAll('[data-won]').map((d) => d.attributes('data-won'))).toEqual([
      'true',
      'false',
      'false',
      'false',
    ])
    expect(outcome(wrapper)).toContain('challengeSeriesProgress.toGo')
  })

  it('says the series is won or lost once a side reaches the wins to decide it', () => {
    expect(outcome(mount(2, 1))).toBe('challengeSeriesProgress.won')
    expect(outcome(mount(0, 2))).toBe('challengeSeriesProgress.lost')
  })
})
