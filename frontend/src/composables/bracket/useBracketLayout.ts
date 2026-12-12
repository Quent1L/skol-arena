import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { ClientBracketMatchWithMetadata, ClientBracketRound } from '@skol-arena/shared'

/** Fixed footprint of the bracket, in CSS pixels: it never varies with the screen. */
export const COL_W = 240
export const MATCH_H = 120
export const HEADER_H = 50

/** The hook joining two matches eats the last pixels of its column. */
const HOOK_W = 4
/** Margin of a card inside its slot: the part of a line the card does not cover. */
const CARD_MARGIN_X = 12
/** The last round only needs enough line to reach the hook on its left. */
const LAST_LINE_W = 120

export interface BracketRoundWithMatches {
  round: ClientBracketRound
  matches: ClientBracketMatchWithMetadata[]
}

export interface BracketLine {
  top: number
  left: number
  width: number
}

export interface BracketHook {
  top: number
  left: number
  width: number
  height: number
}

export interface BracketColumn {
  x: number
  transform: string
  hidden: boolean
  pitch: number
  /** Top of each match slot, from the top of the list (under the round title). */
  tops: number[]
  lines: BracketLine[]
  hooks: BracketHook[]
}

/**
 * Spacing between two matches of a round. With half as many matches per round this is
 * MATCH_H * 2^d, d being the distance to the active round. The ratio also covers the
 * double elimination rounds that keep the match count of the previous one.
 */
function pitchOf(count: number, activeCount: number): number {
  return (MATCH_H * activeCount) / Math.max(1, count)
}

function buildLines(tops: number[], index: number, count: number, nextCount?: number) {
  const isLast = nextCount === undefined
  const straight = nextCount === count
  let right = COL_W - HOOK_W
  if (isLast) right = LAST_LINE_W
  else if (straight) right = COL_W
  // Nothing feeds the first round, so nothing sticks out on its left.
  const left = index === 0 ? CARD_MARGIN_X : 0
  return tops.map((top) => ({ top: top + MATCH_H / 2, left, width: right - left }))
}

function buildHooks(tops: number[], pitch: number, count: number, nextCount?: number) {
  if (nextCount === undefined || nextCount === count) return []
  return tops
    .filter((_, k) => k % 2 === 0 && k + 1 < count)
    .map((top) => ({
      top: top + MATCH_H / 2,
      left: COL_W - HOOK_W,
      width: HOOK_W,
      height: pitch + 1,
    }))
}

export function useBracketLayout(
  rounds: MaybeRefOrGetter<readonly { matches: readonly unknown[] }[]>,
  activeIndex: MaybeRefOrGetter<number>,
  viewportWidth: MaybeRefOrGetter<number>,
) {
  const counts = computed(() => toValue(rounds).map((round) => round.matches.length))
  const activeCount = computed(() => counts.value[toValue(activeIndex)] ?? 0)
  // Not measured yet, or under a hidden tab: one column, as on the narrowest screen.
  const width = computed(() => Math.max(COL_W, toValue(viewportWidth)))
  const visibleCount = computed(() => Math.floor(width.value / COL_W))
  const maxActive = computed(() => Math.max(0, counts.value.length - visibleCount.value))

  const columns = computed<BracketColumn[]>(() =>
    counts.value.map((count, i) => {
      const offset = i - toValue(activeIndex)
      const x = offset * COL_W
      const pitch = pitchOf(count, activeCount.value)
      const tops = Array.from({ length: count }, (_, k) => (pitch - MATCH_H) / 2 + k * pitch)
      const nextCount = counts.value[i + 1]
      return {
        x,
        transform: `translate3d(${offset * 100}%, 0, 0)`,
        hidden: x < 0 || x >= width.value,
        pitch,
        tops,
        lines: counts.value.length > 1 ? buildLines(tops, i, count, nextCount) : [],
        hooks: buildHooks(tops, pitch, count, nextCount),
      }
    }),
  )

  return {
    columns,
    maxActive,
    height: computed(() => HEADER_H + activeCount.value * MATCH_H),
    canPrev: computed(() => toValue(activeIndex) > 0),
    canNext: computed(() => toValue(activeIndex) < maxActive.value),
  }
}

interface PlayableMatch {
  match: { status: string }
  metadata: { isByeMatch: boolean }
}

/** The first round with a match still to play or to validate, else the last round. */
export function currentRoundIndex(rounds: readonly { matches: readonly PlayableMatch[] }[]) {
  const index = rounds.findIndex(({ matches }) =>
    matches.some(
      ({ match, metadata }) =>
        !metadata.isByeMatch && match.status !== 'finalized' && match.status !== 'cancelled',
    ),
  )
  return index === -1 ? Math.max(0, rounds.length - 1) : index
}

/** Scale at which a content fits entirely in a box, never enlarged. */
export function fitScale(
  box: { width: number; height: number },
  content: { width: number; height: number },
): number {
  return Math.min(1, box.width / content.width, box.height / content.height)
}
