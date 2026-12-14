import { describe, it, expect, vi } from 'vitest'
import type { VueWrapper } from '@vue/test-utils'
import type { ChallengeConfig } from '@skol-arena/shared/types/index'
import UInputTags from '@nuxt/ui/components/InputTags.vue'
import USelect from '@nuxt/ui/components/Select.vue'
import { mountWithUi } from '@/test-support/mount'
import ChallengeConfigSection from '../ChallengeConfigSection.vue'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

function mountSection(state: Partial<ChallengeConfig>) {
  return mountWithUi(ChallengeConfigSection, { props: { state } })
}

describe('ChallengeConfigSection', () => {
  it('hides the settings while challenges are off', () => {
    const wrapper = mountSection({ challengeEnabled: false })
    expect(wrapper.findComponent(UInputTags).exists()).toBe(false)
  })

  it('keeps only positive whole stakes, once each and sorted', async () => {
    const state: Partial<ChallengeConfig> = { challengeEnabled: true, challengeStakes: [40] }
    const wrapper = mountSection(state)
    wrapper
      .findComponent(UInputTags)
      .vm.$emit('update:modelValue', ['60', '20', 'abc', '-5', '2.5', '20'])
    expect(state.challengeStakes).toEqual([20, 60])
  })

  it('offers the configured stakes as the default stake', () => {
    const wrapper = mountSection({ challengeEnabled: true, challengeStakes: [20, 40] })
    const select = wrapper.findComponent(USelect) as unknown as VueWrapper
    expect((select.vm.$props as { items: unknown }).items).toEqual([
      { label: '20', value: 20 },
      { label: '40', value: 40 },
    ])
  })
})
