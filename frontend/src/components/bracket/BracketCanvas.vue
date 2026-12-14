<template>
  <section class="mb-10" :style="BRACKET_CSS_VARS">
    <div class="mb-2 flex min-h-9 items-center justify-between gap-3">
      <SectionHeader :icon="SECTION_ICON[bracketType]" :title="title" />
      <UButton
        v-if="rounds.length > 1"
        class="hidden lg:inline-flex"
        color="neutral"
        variant="outline"
        icon="i-fa7-solid:expand"
        :label="t('bracketCanvas.showAll')"
        data-test="bracket-show-all"
        @click="fullscreen = true"
      />
    </div>

    <!-- `overflow: clip`, not `hidden`: a hidden box is a scroll container, which would
         unstick the round titles and let the focus scroll the columns sideways. -->
    <div
      ref="viewportRef"
      role="group"
      :aria-label="title"
      :tabindex="maxActive > 0 ? 0 : undefined"
      class="relative touch-pan-y overflow-clip rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-primary"
      :style="{ height: `${height}px`, transition: animated ? HEIGHT_TRANSITION : undefined }"
      data-test="bracket-viewport"
      @keydown.left.prevent="go(-1)"
      @keydown.right.prevent="go(1)"
    >
      <div class="sticky top-(--bracket-sticky-top,0px) z-20 h-0">
        <UButton
          v-if="canPrev"
          class="absolute top-1.5 left-0 size-[38px] justify-center rounded-full"
          color="neutral"
          variant="outline"
          icon="i-fa7-solid:chevron-left"
          :aria-label="t('common.previous')"
          @click="go(-1)"
        />
        <UButton
          v-if="canNext"
          class="absolute top-1.5 right-0 size-[38px] justify-center rounded-full"
          color="neutral"
          variant="outline"
          icon="i-fa7-solid:chevron-right"
          :aria-label="t('common.next')"
          @click="go(1)"
        />
      </div>

      <BracketColumns
        :rounds="roundsWithMatches"
        :columns="columns"
        :seeds="seeds"
        :bracket-type="bracketType"
        :final-round-id="finalRoundId"
        :animated="animated"
        @go-to-match="emit('goToMatch', $event)"
      />
    </div>

    <BracketFullscreen
      v-model:open="fullscreen"
      :title="title"
      :rounds="roundsWithMatches"
      :seeds="seeds"
      :bracket-type="bracketType"
      :final-round-id="finalRoundId"
      :style-vars="BRACKET_CSS_VARS"
      @go-to-match="emit('goToMatch', $event)"
    />
  </section>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useElementSize, useSwipe } from '@vueuse/core'
import type {
  ClientBracketRound,
  ClientBracketMatchWithMetadata,
  ClientBracketSeed,
} from '@skol-arena/shared'
import BracketColumns from '@/components/bracket/BracketColumns.vue'
import BracketFullscreen from '@/components/bracket/BracketFullscreen.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import {
  COL_W,
  HEADER_H,
  MATCH_H,
  currentRoundIndex,
  useBracketLayout,
} from '@/composables/bracket/useBracketLayout'
import { prefersReducedMotion } from '@/composables/ui/reduced-motion'

interface Props {
  title: string
  rounds: ClientBracketRound[]
  allMatches: ClientBracketMatchWithMetadata[]
  seeds: ClientBracketSeed[]
  finalRoundId?: string
  bracketType: 'winners' | 'losers' | 'bronze'
  /** Round to open on. Defaults to the one being played. */
  initialRound?: number
}

const props = defineProps<Props>()
const emit = defineEmits<{ goToMatch: [matchId: string] }>()

const { t } = useI18n()

const BRACKET_CSS_VARS = {
  '--bracket-col-w': `${COL_W}px`,
  '--bracket-match-h': `${MATCH_H}px`,
  '--bracket-header-h': `${HEADER_H}px`,
}
const SECTION_ICON = {
  winners: 'fa fa-sitemap',
  losers: 'fa fa-rotate-left',
  bronze: 'fa fa-medal',
}
const SWIPE_THRESHOLD_PX = 50
const FLIP = { duration: 300, easing: 'ease-in-out' }
/** Same pace as the cards, so the bottom edge follows the last one. */
const HEIGHT_TRANSITION = `height ${FLIP.duration}ms ${FLIP.easing}`

const roundsWithMatches = computed(() =>
  props.rounds.map((round) => ({
    round,
    matches: props.allMatches
      .filter((m) => m.round.id === round.id)
      .sort((a, b) => a.metadata.matchNumber - b.metadata.matchNumber),
  })),
)

const viewportRef = ref<HTMLElement | null>(null)
const { width: measuredWidth } = useElementSize(viewportRef)
const width = ref(0)
onMounted(() => (width.value = viewportRef.value?.clientWidth ?? 0))
// A new width can change the height, hence the page scrollbar, hence the width again: within
// the observer's own frame the browser reports that as an error, which the app would show.
watch(measuredWidth, (value) => requestAnimationFrame(() => (width.value = value)))
const fullscreen = ref(false)
const animated = ref(false)
// Read once: a result landing while someone reads the bracket must not move them.
const activeIndex = ref(props.initialRound ?? currentRoundIndex(roundsWithMatches.value))

const { columns, height, maxActive, canPrev, canNext } = useBracketLayout(
  roundsWithMatches,
  activeIndex,
  width,
)

watch(
  maxActive,
  (max) => {
    if (activeIndex.value <= max) return
    animated.value = false
    activeIndex.value = max
  },
  { immediate: true },
)

interface FlipStart {
  el: HTMLElement
  top: number
  height: number
}

/** Where each card and connector is on screen right now, mid-animation included. */
function flipStarts(): FlipStart[] {
  const els = viewportRef.value?.querySelectorAll<HTMLElement>('[data-flip]') ?? []
  return [...els].map((el) => {
    const matrix = new DOMMatrix(getComputedStyle(el).transform)
    return {
      el,
      top: Number.parseFloat(el.style.top) + matrix.m42,
      height: el.offsetHeight * matrix.d,
    }
  })
}

/** Plays every element from where it was to its new place. Hooks change height too. */
function playFlip(starts: FlipStart[]) {
  // Read every size before starting any animation, so the layout is computed once.
  const moves = starts.map(({ el, top, height }) => ({
    el,
    dy: top - Number.parseFloat(el.style.top),
    scale: el.offsetHeight ? height / el.offsetHeight : 1,
  }))
  for (const { el, dy, scale } of moves) {
    const from = `translateY(${dy}px) scaleY(${scale})`
    el.animate([{ transform: from }, { transform: 'none' }], FLIP)
  }
}

async function go(direction: -1 | 1) {
  const target = activeIndex.value + direction
  if (target < 0 || target > maxActive.value) return

  const viewport = viewportRef.value
  const hadFocus = !!viewport?.contains(document.activeElement)
  const motion = !prefersReducedMotion()
  const starts = motion ? flipStarts() : []
  animated.value = motion
  activeIndex.value = target
  await nextTick()
  playFlip(starts)

  // The focused button or card may have just left: keep the arrow keys working.
  const focused = document.activeElement
  if (hadFocus && (!viewport?.contains(focused) || focused?.closest('[inert]'))) {
    viewport?.focus({ preventScroll: true })
  }
}

useSwipe(viewportRef, {
  threshold: SWIPE_THRESHOLD_PX,
  onSwipeEnd: (_, direction) => {
    if (direction === 'left') go(1)
    if (direction === 'right') go(-1)
  },
})
</script>
