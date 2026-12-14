import { describe, it, expect, vi } from 'vitest'
import { defineComponent, h, KeepAlive, nextTick, ref } from 'vue'
import { mount } from '@vue/test-utils'
import { onReturn } from '../onReturn'

function setup(childShownLate: boolean) {
  const fn = vi.fn()
  const Child = defineComponent({
    setup: () => {
      onReturn(fn)
      return () => h('i')
    },
  })
  const ready = ref(!childShownLate)
  const View = defineComponent({
    name: 'KeptView',
    setup: () => () => (ready.value ? h(Child) : h('p')),
  })
  const shown = ref(true)
  mount(() => h(KeepAlive, null, shown.value ? h(View) : h('span')))
  return { fn, ready, shown }
}

async function leaveAndReturn(shown: { value: boolean }) {
  shown.value = false
  await nextTick()
  shown.value = true
  await nextTick()
}

describe('onReturn', () => {
  it('skips the first display and runs on each return', async () => {
    const { fn, shown } = setup(false)
    await nextTick()
    expect(fn).not.toHaveBeenCalled()
    await leaveAndReturn(shown)
    expect(fn).toHaveBeenCalledTimes(1)
  })

  it('runs on the first return of a component mounted after its view', async () => {
    const { fn, ready, shown } = setup(true)
    ready.value = true
    await nextTick()
    await leaveAndReturn(shown)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
