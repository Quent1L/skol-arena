import { beforeEach, describe, expect, it, vi } from 'vitest'
import { nextTick } from 'vue'

/** The state is read from the storage once, when the module loads. */
async function load() {
  vi.resetModules()
  return (await import('../useGlassEffect')).useGlassEffect()
}

describe('useGlassEffect', () => {
  beforeEach(() => localStorage.clear())

  it('starts enabled, at the default transparency', async () => {
    const glass = await load()
    expect(glass.enabled.value).toBe(true)
    expect(glass.lens.value).toBe(true)
    expect(glass.opacity.value).toBe(72)
  })

  it('remembers every choice', async () => {
    const glass = await load()
    glass.transparency.value = 20
    glass.enabled.value = false
    glass.lens.value = false
    await nextTick()

    const reloaded = await load()
    expect(reloaded.enabled.value).toBe(false)
    expect(reloaded.lens.value).toBe(false)
    expect(reloaded.opacity.value).toBe(100)
    expect(reloaded.transparency.value).toBe(20)
  })

  it.each([
    ['garbage', 28],
    ['0', 10],
    ['100', 60],
  ])('turns a stored "%s" into %i', async (stored, expected) => {
    localStorage.setItem('skol.glass.transparency', stored)
    expect((await load()).transparency.value).toBe(expected)
  })
})
