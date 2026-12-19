import { describe, it, expect, vi } from 'vitest'
import { mountWithPlugins } from '@/test-support/mount'
import AutomationTermNotice from '../AutomationTermNotice.vue'

vi.mock('vue-i18n', () => ({ useI18n: () => ({ t: (k: string) => k, locale: { value: 'fr' } }) }))

const term = (elapsed: boolean) => ({
  lastDay: new Date(2026, 11, 31),
  rolloverAt: new Date('2027-01-01T00:00:00Z'),
  elapsed,
})

describe('AutomationTermNotice', () => {
  it("announces a running chain's last day and its rollover", () => {
    const wrapper = mountWithPlugins(AutomationTermNotice, {
      props: { term: term(false), mode: 'chain', isDraft: false },
    })
    expect(wrapper.text()).toContain('automationTermNotice.chain')
    expect(wrapper.text()).not.toContain('automationTermNotice.elapsedTitle')
  })

  it("counts a draft's chain from the day it is started", () => {
    const wrapper = mountWithPlugins(AutomationTermNotice, {
      props: { term: term(false), mode: 'chain', isDraft: true },
    })
    expect(wrapper.text()).toContain('automationTermNotice.chainDraft')
  })

  it('warns when the term is already over', () => {
    const wrapper = mountWithPlugins(AutomationTermNotice, {
      props: { term: term(true), mode: 'chain', isDraft: false },
    })
    expect(wrapper.text()).toContain('automationTermNotice.elapsedTitle')
    expect(wrapper.text()).toContain('automationTermNotice.elapsedChain')
  })

  it('tells a draft it will close once started, not once saved', () => {
    const wrapper = mountWithPlugins(AutomationTermNotice, {
      props: { term: term(true), mode: 'close', isDraft: true },
    })
    expect(wrapper.text()).toContain('automationTermNotice.elapsedCloseDraft')
  })
})
