import { beforeEach, describe, it, expect, vi } from 'vitest'
import { nextTick, ref } from 'vue'
import type { VueWrapper } from '@vue/test-utils'
import type {
  ClientBracketMatchWithMetadata,
  ClientBracketRound,
  ClientBracketSeed,
} from '@skol-arena/shared'
import { mountWithUi } from '@/test-support/mount'
import BracketCanvas from '../BracketCanvas.vue'

const width = ref(359)
const reducedMotion = vi.hoisted(() => ({ value: false }))

vi.mock('vue-i18n', async (original) => ({
  ...(await original<object>()),
  ...(await import('@/test-support/mock-modules')).i18nEchoMock(),
}))
vi.mock('@vueuse/core', async (original) => ({
  ...(await original<object>()),
  useElementSize: () => ({ width, height: ref(800) }),
}))
vi.mock('@/composables/ui/reduced-motion', () => ({
  prefersReducedMotion: () => reducedMotion.value,
}))
vi.mock('@/composables/avatar/avatar.service', () => ({
  useAvatarService: () => ({ versionFor: () => null, avatarUrl: vi.fn(), avatarSrcset: vi.fn() }),
}))

const rounds = [4, 2, 1].map((matchesCount, i) => ({
  id: `r${i}`,
  roundNumber: i,
  roundName: `Round ${i}`,
  matchesCount,
})) as unknown as ClientBracketRound[]

/** `played` rounds are finalized, the others still to play. */
function matchesWith(played: number) {
  return rounds.flatMap((round, i) =>
    Array.from({ length: round.matchesCount }, (_, k) => ({
      round,
      metadata: { matchNumber: k, isByeMatch: false },
      match: {
        id: `m${i}-${k}`,
        status: i < played ? 'finalized' : 'scheduled',
        sides: [
          { position: 1, entryId: 'a', score: 0 },
          { position: 2, entryId: 'b', score: 0 },
        ],
      },
    })),
  ) as unknown as ClientBracketMatchWithMetadata[]
}

const animate = vi.fn()

function mountCanvas(props: object = {}) {
  return mountWithUi(BracketCanvas, {
    props: {
      title: 'Main',
      rounds,
      allMatches: matchesWith(0),
      seeds: [] as ClientBracketSeed[],
      bracketType: 'winners' as const,
      ...props,
    },
  })
}

type Canvas = Pick<VueWrapper, 'find' | 'findAll'>
const viewport = (w: Canvas) => w.find('[data-test="bracket-viewport"]')
const button = (w: Canvas, name: string) => w.find(`button[aria-label="common.${name}"]`)
const heightTransition = (w: Canvas) => (viewport(w).element as HTMLElement).style.transition
/** The active round is the only column that has not moved. */
function activeRound(w: Canvas) {
  return w
    .findAll('[data-test="bracket-column"]')
    .findIndex((c) => (c.element as HTMLElement).style.transform.startsWith('translate3d(0'))
}
async function settle() {
  await nextTick()
  await nextTick()
}

describe('BracketCanvas', () => {
  beforeEach(() => {
    width.value = 359
    reducedMotion.value = false
    animate.mockClear()
    HTMLElement.prototype.animate = animate
    vi.stubGlobal(
      'DOMMatrix',
      class {
        m42 = 0
        d = 1
      },
    )
  })

  it('opens on the round being played, without animation', () => {
    const wrapper = mountCanvas({ allMatches: matchesWith(1) })
    expect(activeRound(wrapper)).toBe(1)
    expect(animate).not.toHaveBeenCalled()
    expect(heightTransition(wrapper)).toBe('')
  })

  it('opens on initialRound when given one', () => {
    expect(activeRound(mountCanvas({ allMatches: matchesWith(1), initialRound: 0 }))).toBe(0)
  })

  it('does not move the reader when a result lands', async () => {
    const wrapper = mountCanvas()
    await wrapper.setProps({ allMatches: matchesWith(1) })
    expect(activeRound(wrapper)).toBe(0)
  })

  it('moves with the buttons, hiding each one at its end', async () => {
    const wrapper = mountCanvas()
    expect(button(wrapper, 'previous').exists()).toBe(false)

    await button(wrapper, 'next').trigger('click')
    await settle()
    expect(activeRound(wrapper)).toBe(1)
    expect(animate).toHaveBeenCalled()
    expect(heightTransition(wrapper)).toContain('height 300ms')

    await button(wrapper, 'next').trigger('click')
    await settle()
    expect(activeRound(wrapper)).toBe(2)
    expect(button(wrapper, 'next').exists()).toBe(false)
  })

  it('keeps the arrow keys working once the focused button is gone', async () => {
    const wrapper = mountCanvas({ initialRound: 1 })
    const next = button(wrapper, 'next')
    ;(next.element as HTMLElement).focus()
    await next.trigger('click')
    await settle()
    expect(document.activeElement).toBe(viewport(wrapper).element)

    await viewport(wrapper).trigger('keydown', { key: 'ArrowLeft' })
    await settle()
    expect(activeRound(wrapper)).toBe(1)
  })

  it('comes back to the first round when they all fit, without animation', async () => {
    const wrapper = mountCanvas({ initialRound: 2 })
    width.value = 1000
    await settle()
    await new Promise(requestAnimationFrame)
    await settle()
    expect(activeRound(wrapper)).toBe(0)
    expect(button(wrapper, 'next').exists()).toBe(false)
    expect(animate).not.toHaveBeenCalled()
  })

  it('jumps straight to the round under reduced motion', async () => {
    reducedMotion.value = true
    const wrapper = mountCanvas()
    await button(wrapper, 'next').trigger('click')
    await settle()
    expect(activeRound(wrapper)).toBe(1)
    expect(animate).not.toHaveBeenCalled()
    expect(heightTransition(wrapper)).toBe('')
  })

  it('opens a match with the mouse or the keyboard', async () => {
    const wrapper = mountCanvas()
    const cards = wrapper.findAll('[role="link"]')
    await cards[0]!.trigger('click')
    await cards[1]!.trigger('keydown', { key: 'Enter' })
    expect(wrapper.findComponent(BracketCanvas).emitted('goToMatch')).toEqual([['m0-0'], ['m0-1']])
  })
})
