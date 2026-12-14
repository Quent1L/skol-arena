import { computed } from 'vue'
import { useLocalStorage } from '@vueuse/core'

/** Bounds of the transparency, in %: past the upper one the labels get hard to read. */
export const GLASS_TRANSPARENCY = { min: 10, max: 60, step: 2, default: 28 } as const

// Module level: the settings page and every glass surface share the same state.
const enabled = useLocalStorage('skol.glass.enabled', true)
const lens = useLocalStorage('skol.glass.lens', true)
const storedTransparency = useLocalStorage<number>(
  'skol.glass.transparency',
  GLASS_TRANSPARENCY.default,
)

const transparency = computed<number>({
  get: () => {
    const value = storedTransparency.value
    if (!Number.isFinite(value)) return GLASS_TRANSPARENCY.default
    return Math.min(GLASS_TRANSPARENCY.max, Math.max(GLASS_TRANSPARENCY.min, value))
  },
  set: (value) => (storedTransparency.value = value),
})

/** How opaque the glass tint is, in %: fully once the transparency is off. */
const opacity = computed(() => (enabled.value ? 100 - transparency.value : 100))

/**
 * Only Chromium runs an SVG filter on a backdrop, which the lens needs. Not `userAgentData`:
 * it is missing over plain HTTP, hence on a self-hosted LAN instance.
 */
export const canRefract = () => navigator.userAgent.includes('Chrome/')

/**
 * This device's preference for the floating bottom nav: `enabled` lets the page show through,
 * `lens` bends it at the edges on top of that.
 */
export function useGlassEffect() {
  return { enabled, lens, transparency, opacity }
}
