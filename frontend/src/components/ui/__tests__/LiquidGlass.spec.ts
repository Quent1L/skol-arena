import { afterEach, describe, expect, it } from 'vitest'
import { mount } from '@vue/test-utils'
import { useGlassEffect } from '@/composables/ui/useGlassEffect'
import LiquidGlass from '../LiquidGlass.vue'

const { enabled, transparency } = useGlassEffect()

const mountGlass = () => mount(LiquidGlass).get<HTMLElement>('.liquid-glass')

describe('LiquidGlass', () => {
  afterEach(() => {
    enabled.value = true
  })

  it('blurs the page at the chosen transparency', () => {
    transparency.value = 20
    const glass = mountGlass()
    expect(glass.find('.liquid-glass-backdrop').exists()).toBe(true)
    expect(glass.attributes('style')).toContain('--glass-user-opacity: 80%')
  })

  it('drops the blur and turns solid once disabled', () => {
    enabled.value = false
    const glass = mountGlass()
    expect(glass.find('.liquid-glass-backdrop').exists()).toBe(false)
    expect(glass.attributes('style')).toContain('--glass-user-opacity: 100%')
  })
})
