import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { useGlassEffect } from '@/composables/ui/useGlassEffect'

vi.mock('@vueuse/core', async (importOriginal) => {
  const { ref } = await import('vue')
  return {
    ...(await importOriginal<typeof import('@vueuse/core')>()),
    useElementSize: () => ({ width: ref(300), height: ref(56) }),
  }
})

const { enabled, transparency } = useGlassEffect()

async function mountGlass() {
  const { default: LiquidGlass } = await import('../LiquidGlass.vue')
  return mount(LiquidGlass).get<HTMLElement>('.liquid-glass')
}

describe('LiquidGlass', () => {
  // What tells Chromium, the only engine that refracts, from the others.
  beforeEach(() =>
    Object.defineProperty(navigator, 'userAgentData', { value: {}, configurable: true }),
  )
  afterEach(() => {
    Reflect.deleteProperty(navigator, 'userAgentData')
    enabled.value = true
  })

  it('refracts at the chosen transparency', async () => {
    transparency.value = 20
    const glass = await mountGlass()
    expect(glass.find('svg').exists()).toBe(true)
    expect(glass.attributes('style')).toContain('--glass-user-opacity: 80%')
  })

  it('drops every filter and turns solid once disabled', async () => {
    enabled.value = false
    const glass = await mountGlass()
    expect(glass.find('svg').exists()).toBe(false)
    expect(glass.attributes('style')).toContain('--glass-user-opacity: 100%')
    expect(glass.element.style.backdropFilter).toBe('none')
  })
})
