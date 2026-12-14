import { describe, it, expect, vi } from 'vitest'
import { mountWithPlugins } from '@/test-support/mount'
import ChallengeDeltaLines from '../ChallengeDeltaLines.vue'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (k: string) => k }) }))

describe('ChallengeDeltaLines', () => {
  it('shows the stake and the shield of a decided challenge', () => {
    const wrapper = mountWithPlugins(ChallengeDeltaLines, {
      props: { challengeDelta: 6, shieldDelta: 7 },
    })
    const text = wrapper.text()
    expect(text).toContain('challengeDeltaLines.won')
    expect(text).toContain('+6')
    expect(text).toContain('challengeDeltaLines.shield')
    expect(text).toContain('+7')
  })

  it('shows a lost challenge in red', () => {
    const wrapper = mountWithPlugins(ChallengeDeltaLines, {
      props: { challengeDelta: -34, shieldDelta: 0 },
    })
    expect(wrapper.text()).toContain('challengeDeltaLines.lost')
    expect(wrapper.text()).toContain('-34')
    expect(wrapper.text()).not.toContain('challengeDeltaLines.shield')
  })

  it('renders nothing on a plain match', () => {
    const wrapper = mountWithPlugins(ChallengeDeltaLines, { props: {} })
    expect(wrapper.find('[data-test="challenge-delta-lines"]').exists()).toBe(false)
  })
})
