import { describe, it, expect } from 'vitest'
import { ref } from 'vue'
import {
  COL_W,
  HEADER_H,
  MATCH_H,
  currentRoundIndex,
  fitScale,
  useBracketLayout,
} from '../useBracketLayout'

const roundsOf = (...counts: number[]) =>
  counts.map((count) => ({ matches: Array.from({ length: count }, () => ({})) }))
const TEAMS_32 = roundsOf(16, 8, 4, 2, 1)

describe('useBracketLayout', () => {
  it.each([
    [-2, 30, -45],
    [-1, 60, -30],
    [0, 120, 0],
    [1, 240, 60],
    [2, 480, 180],
  ])('spaces the round at distance %i by %ipx from %ipx', (d, pitch, offset) => {
    const { columns } = useBracketLayout(TEAMS_32, 2, 1200)
    const column = columns.value[2 + d]!
    expect(column.pitch).toBe(pitch)
    expect(column.tops[0]).toBe(offset)
    expect(column.x).toBe(d * COL_W)
    if (column.tops.length > 1) expect(column.tops[1]).toBe(offset + pitch)
  })

  it.each([
    [0, 4],
    [359, 4],
    [480, 3],
    [1199, 1],
    [1200, 0],
    [2000, 0],
  ])('at %ipx wide, the last active round is %i', (width, expected) => {
    expect(useBracketLayout(TEAMS_32, 0, width).maxActive.value).toBe(expected)
  })

  it('sizes the viewport on the active round', () => {
    const active = ref(0)
    const { height } = useBracketLayout(TEAMS_32, active, 359)
    expect(height.value).toBe(HEADER_H + 16 * MATCH_H)
    active.value = 4
    expect(height.value).toBe(HEADER_H + MATCH_H)
  })

  it('offers previous and next only where there is a round to reach', () => {
    const active = ref(0)
    const { canPrev, canNext } = useBracketLayout(TEAMS_32, active, 480)
    expect([canPrev.value, canNext.value]).toEqual([false, true])
    active.value = 3
    expect([canPrev.value, canNext.value]).toEqual([true, false])
  })

  it('hides the columns out of the viewport, not the one peeking in', () => {
    const { columns } = useBracketLayout(TEAMS_32, 1, 359)
    expect(columns.value.map((c) => c.hidden)).toEqual([true, false, false, true, true])
  })

  it('joins each pair of centres with a hook centred on the next match', () => {
    const { columns } = useBracketLayout(TEAMS_32, 1, 1200)
    for (const [i, column] of columns.value.slice(0, -1).entries()) {
      const next = columns.value[i + 1]!
      expect(column.hooks).toHaveLength(next.tops.length)
      column.hooks.forEach((hook, j) => {
        expect(hook.top).toBe(column.lines[2 * j]!.top)
        expect(hook.top + hook.height - 1).toBe(column.lines[2 * j + 1]!.top)
        expect(hook.top + (hook.height - 1) / 2).toBe(next.lines[j]!.top)
      })
    }
    expect(columns.value.at(-1)!.hooks).toEqual([])
    expect(columns.value.at(-1)!.lines[0]!.width).toBe(120)
  })

  it('keeps rounds of the same size level, joined by a straight line', () => {
    const { columns } = useBracketLayout(roundsOf(4, 4, 2, 2), 0, 960)
    expect(columns.value[1]!.tops).toEqual(columns.value[0]!.tops)
    expect(columns.value[0]!.hooks).toEqual([])
    expect(columns.value[0]!.lines[0]!.left + columns.value[0]!.lines[0]!.width).toBe(COL_W)
    expect(columns.value[1]!.hooks).toHaveLength(2)
  })

  it('draws no connector around a lone match', () => {
    const { columns } = useBracketLayout(roundsOf(1), 0, 1200)
    expect(columns.value[0]).toMatchObject({ lines: [], hooks: [] })
  })
})

describe('currentRoundIndex', () => {
  const round = (...statuses: string[]) => ({
    matches: statuses.map((s) => ({
      match: { status: s === 'bye' ? 'scheduled' : s },
      metadata: { isByeMatch: s === 'bye' },
    })),
  })

  it.each([
    ['a new bracket', [round('scheduled', 'scheduled'), round('scheduled')], 0],
    ['a round under way', [round('finalized', 'scheduled'), round('scheduled')], 0],
    ['a finished round', [round('finalized', 'cancelled'), round('scheduled')], 1],
    ['byes', [round('finalized', 'bye'), round('scheduled')], 1],
    ['a disputed match', [round('finalized', 'disputed'), round('scheduled')], 0],
    ['everything played', [round('finalized', 'finalized'), round('finalized')], 1],
    ['no round', [], 0],
  ])('handles %s', (_, rounds, expected) => {
    expect(currentRoundIndex(rounds)).toBe(expected)
  })
})

describe('fitScale', () => {
  it('fits the tighter dimension and never enlarges', () => {
    const content = { width: 1200, height: 1970 }
    expect(fitScale({ width: 1900, height: 985 }, content)).toBe(0.5)
    expect(fitScale({ width: 600, height: 1970 }, content)).toBe(0.5)
    expect(fitScale({ width: 4000, height: 4000 }, content)).toBe(1)
  })
})
