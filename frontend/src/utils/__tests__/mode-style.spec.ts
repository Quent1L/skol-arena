import { describe, expect, it } from 'vitest'
import { tournamentModeEnum } from '@skol-arena/shared'
import { MODE_STYLE } from '../mode-style'

describe('MODE_STYLE', () => {
  it('gives every tournament mode its own icon and colour', () => {
    const styles = tournamentModeEnum.map((mode) => MODE_STYLE[mode])
    expect(styles.every(Boolean)).toBe(true)
    expect(new Set(styles.map((s) => s.icon)).size).toBe(styles.length)
    expect(new Set(styles.map((s) => s.text)).size).toBe(styles.length)
  })
})
