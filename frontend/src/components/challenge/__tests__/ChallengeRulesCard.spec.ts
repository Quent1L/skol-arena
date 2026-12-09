import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import ChallengeRulesCard from '../ChallengeRulesCard.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, unknown>) =>
      params ? `${key} ${JSON.stringify(params)}` : key,
  }),
}))

const getSeasonById = vi.fn()
vi.mock('@/composables/ranked/ranked.api', () => ({
  rankedApi: { getSeasonById: (...a: unknown[]) => getSeasonById(...a) },
}))

const config = {
  challengeEnabled: true,
  challengeFormats: ['bo1', 'bo3', 'bo5'],
  challengeStakes: [20, 40, 60],
  challengeDefaultStake: 40,
  challengeResponseDelayHours: 48,
  challengeDurationDays: 14,
  challengeMaxActive: 2,
  challengeShieldMinGain: 5,
}

async function mountCard(over: Partial<typeof config> = {}) {
  getSeasonById.mockResolvedValue({ rankedConfig: { ...config, ...over } })
  const wrapper = mountWithUi(ChallengeRulesCard, { props: { tournamentId: 't1' } })
  await flushPromises()
  return wrapper
}

describe('ChallengeRulesCard', () => {
  it('stays hidden while the season has challenges off', async () => {
    const wrapper = await mountCard({ challengeEnabled: false })
    expect(wrapper.find('[data-test="challenge-rules"]').exists()).toBe(false)
  })

  it("states the season's settings", async () => {
    const wrapper = await mountCard()
    expect(wrapper.find('[data-test="challenge-rules-formats"]').text()).toBe('Bo1 · Bo3 · Bo5')
    expect(wrapper.text()).toContain('challengeRulesCard.hours {"n":48}')
    expect(wrapper.text()).toContain('challengeRulesCard.daysAfter {"n":14}')
  })

  // Always shown, nothing to unfold: the Format page is where players read the rules.
  it("works the spec's example out at the default stake: Bo3, 40, 85 % over the series, 6/34", async () => {
    const wrapper = await mountCard()
    expect(wrapper.find('[data-test="challenge-rules-example"]').text()).toContain(
      '{"format":"Bo3","stake":40,"odds":85,"favWin":6,"favLose":34}',
    )
  })
})
