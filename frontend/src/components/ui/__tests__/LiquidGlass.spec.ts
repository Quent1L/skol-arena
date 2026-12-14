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

const { enabled, lens, transparency } = useGlassEffect()

async function mountGlass() {
  const { default: LiquidGlass } = await import('../LiquidGlass.vue')
  return mount(LiquidGlass).get<HTMLElement>('.liquid-glass')
}

describe('LiquidGlass', () => {
  // What tells Chromium, the only engine that refracts, from the others.
  beforeEach(() =>
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 Chrome/150.0.0.0'),
  )
  afterEach(() => {
    vi.restoreAllMocks()
    enabled.value = true
    lens.value = true
  })

  it('refracts at the chosen transparency', async () => {
    transparency.value = 20
    const glass = await mountGlass()
    expect(glass.find('svg').exists()).toBe(true)
    expect(glass.find('.liquid-glass-backdrop').exists()).toBe(true)
    expect(glass.attributes('style')).toContain('--glass-user-opacity: 80%')
  })

  it('keeps the blur but not the refraction without the lens', async () => {
    lens.value = false
    const glass = await mountGlass()
    expect(glass.find('svg').exists()).toBe(false)
    expect(glass.find('.liquid-glass-backdrop').exists()).toBe(true)
  })

  it('drops every filter and turns solid once disabled', async () => {
    enabled.value = false
    const glass = await mountGlass()
    expect(glass.find('svg').exists()).toBe(false)
    expect(glass.attributes('style')).toContain('--glass-user-opacity: 100%')
    expect(glass.find('.liquid-glass-backdrop').exists()).toBe(false)
  })
})
