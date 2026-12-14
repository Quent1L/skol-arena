import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithPlugins } from '@/test-support/mount'
import MmrExplainerCard from '../MmrExplainerCard.vue'

vi.mock('vue-i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

vi.mock('@/composables/ranked/ranked.api', () => ({
  rankedApi: {
    getSeasonById: () =>
      Promise.resolve({ rankedConfig: { baseMmr: 1000, kFactor: 32, placementMatches: 5 } }),
  },
}))

async function mountCard(maxSidesPerMatch?: number) {
  const wrapper = mountWithPlugins(MmrExplainerCard, {
    props: { tournamentId: 't1', maxSidesPerMatch },
    global: { stubs: { USkeleton: true } },
  })
  await flushPromises()
  return wrapper
}

describe('MmrExplainerCard', () => {
  it('explains the duels of a match with several sides', async () => {
    const wrapper = await mountCard(4)
    expect(wrapper.find('[data-test="mmr-nway"]').exists()).toBe(true)
    expect(wrapper.text()).toContain('mmrExplainerCard.nwayDetail')
  })

  it('says nothing about it in a duel-only season', async () => {
    const wrapper = await mountCard()
    expect(wrapper.find('[data-test="mmr-nway"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('mmrExplainerCard.nwayDetail')
  })
})
