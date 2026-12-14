import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithUi } from '@/test-support/mount'
import SlideConfirm from '../SlideConfirm.vue'

vi.mock('vue-i18n', async (importOriginal) => ({
  ...(await importOriginal<typeof import('vue-i18n')>()),
  useI18n: () => ({ t: (key: string) => key }),
}))

async function slideToEnd(onConfirm: () => Promise<unknown>) {
  const wrapper = mountWithUi(SlideConfirm, { props: { label: 'Slide', onConfirm } })
  await wrapper.find('[role="slider"]').trigger('keydown', { key: 'End' })
  // Past the spinner's floor, so the outcome is painted.
  await new Promise((r) => setTimeout(r, 350))
  await flushPromises()
  return wrapper
}

describe('SlideConfirm', () => {
  it('lands on the done state once the action resolves', async () => {
    const wrapper = await slideToEnd(() => Promise.resolve())
    expect(wrapper.find('[data-phase]').attributes('data-phase')).toBe('done')
    expect(wrapper.findComponent(SlideConfirm).emitted('done')).toHaveLength(1)
  })

  it('shows the failure and lets the player slide again when the action rejects', async () => {
    const wrapper = await slideToEnd(() => Promise.reject(new Error('nope')))
    expect(wrapper.find('[data-phase]').attributes('data-phase')).toBe('error')
    expect(wrapper.text()).toContain('slideConfirm.error')
    expect(wrapper.findComponent(SlideConfirm).emitted('error')).toHaveLength(1)
  })
})
