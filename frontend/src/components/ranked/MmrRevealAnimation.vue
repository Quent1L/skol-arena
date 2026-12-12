<template>
  <Teleport to="body">
    <div
      class="reveal-backdrop fixed inset-0 z-[500] flex items-center justify-center px-4"
      :class="{ 'is-counting': phase !== 'entry' }"
    >
      <div
        class="reveal-card relative w-full max-w-sm rounded-2xl border border-outline-variant bg-surface-container-low text-highlighted overflow-hidden"
        :class="{ 'is-demoted': rankRevealed && rankDirection === 'down' }"
        role="dialog"
        aria-modal="true"
      >
        <!-- Rank, laid out like the rank card of the player profile -->
        <div class="flex flex-col items-center gap-3 px-6 pt-8 pb-5">
          <div
            v-if="reasonLabel"
            class="rounded-full bg-surface-container-high px-3 py-1 text-xs font-semibold text-muted"
          >
            {{ reasonLabel }}
          </div>

          <Transition name="badge-swap" mode="out-in">
            <div :key="badgeIndex" class="flex flex-col items-center gap-3">
              <div
                class="flex size-20 items-center justify-center rounded-2xl"
                :class="badgeTileClass"
              >
                <i :class="badgeIconClass" class="text-3xl" aria-hidden="true" />
              </div>
              <div
                class="font-headline text-2xl font-bold"
                :class="isProvisional ? 'text-muted' : 'text-highlighted'"
              >
                {{ badgeTierName }}
              </div>
            </div>
          </Transition>

          <!-- Its room is kept from the start, so the card does not grow mid-reveal. -->
          <div v-if="segments.length > 1" class="h-7">
            <Transition name="rank-up-text">
              <div
                v-if="rankRevealed"
                class="inline-flex h-full items-center gap-1.5 rounded-full px-3 text-sm font-semibold"
                :class="rankChangeClass"
              >
                <i
                  class="fa text-xs"
                  :class="rankDirection === 'up' ? 'fa-arrow-up' : 'fa-arrow-down'"
                  aria-hidden="true"
                />
                {{ rankChangeText }}
              </div>
            </Transition>
          </div>
        </div>

        <!-- MMR counter -->
        <div class="flex flex-col items-center px-6 pb-5">
          <span
            data-testid="mmr-counter"
            class="text-5xl font-extrabold tabular-nums transition-colors duration-500"
            :class="mmrCounterClass"
            >{{ displayMmr }}</span
          >
          <div class="mt-3 flex h-8 items-center gap-2 text-sm font-bold tabular-nums">
            <span class="text-muted">{{ event.mmrBefore }}</span>
            <span
              v-if="pending || (phase === 'entry' && !isProvisional)"
              data-testid="mmr-delta-pending"
              class="rounded-full bg-surface-container-highest px-3 py-1 text-muted"
              :class="{ 'delta-wait': pending }"
              aria-hidden="true"
              >±</span
            >
            <Transition name="delta-pop">
              <span
                v-if="phase !== 'entry' && !isProvisional"
                data-testid="mmr-delta"
                class="rounded-full px-3 py-1"
                :class="
                  event.mmrDelta >= 0
                    ? 'bg-success-container text-match-win'
                    : 'bg-error-container text-match-loss'
                "
              >
                {{ displayDelta >= 0 ? '+' : '' }}{{ displayDelta }}
              </span>
            </Transition>
          </div>
        </div>

        <Transition name="fade-up">
          <ChallengeDeltaLines
            v-if="!isProvisional && (phase === 'settled' || phase === 'done')"
            class="items-center pb-4"
            :challenge-delta="event.challengeDelta"
            :shield-delta="event.shieldDelta"
          />
        </Transition>

        <Transition name="fade-up">
          <ChallengeSeriesProgress
            v-if="event.challenge && (phase === 'settled' || phase === 'done')"
            class="pb-4"
            :series="event.challenge"
          />
        </Transition>

        <!-- Encouragement message -->
        <Transition name="fade-up">
          <div
            v-if="event.encouragementMessage && (phase === 'settled' || phase === 'done')"
            class="text-center px-6 pb-4 text-sm font-semibold"
            :class="encouragementClass"
          >
            {{ event.encouragementMessage }}
          </div>
        </Transition>

        <!-- Progress bar -->
        <div class="px-6 pb-5">
          <MmrProgressBar
            :segments="segments"
            :active-index="activeIndex"
            :progressed="progressed"
            :completed="completed"
            :provisional="isProvisional"
            :instant="instant"
            :resetting="resetting"
            :show-tier-name="false"
            :duration-ms="TIMING.segment"
          />
        </div>

        <!-- Dismiss -->
        <div class="px-6 pb-6 min-h-17">
          <Transition name="fade-up">
            <button
              v-if="phase === 'done'"
              ref="continueButton"
              type="button"
              class="min-h-11 w-full rounded-full bg-primary-container text-sm font-semibold text-on-primary-container transition hover:bg-primary-container/75"
              @click="emit('close')"
            >
              {{ t('mmrRevealAnimation.continue') }}
            </button>
          </Transition>
        </div>
      </div>
    </div>
  </Teleport>
</template>

<script setup lang="ts">
import { ref, computed, nextTick, onMounted, onUnmounted, useTemplateRef, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { MmrAnimationEventResponse, ClientRankTier } from '@skol-arena/shared'
import { getTierIconClass, getTierIconTileClass } from '@/composables/ranked/tier-style'
import { buildMmrBarSegments, type MmrBarSegment } from '@/composables/ranked/mmr-progress'
import { useMmrBarPlayback, MMR_REVEAL_TIMING } from '@/composables/ranked/useMmrBarPlayback'
import { useCountUp } from '@/composables/ui/useCountUp'
import { useServerLabels } from '@/i18n/serverLabels'
import MmrProgressBar from './MmrProgressBar.vue'
import ChallengeDeltaLines from './ChallengeDeltaLines.vue'
import ChallengeSeriesProgress from './ChallengeSeriesProgress.vue'
import { holdScreen } from '@/composables/useScreenTakeover'

const { t } = useI18n()
const { tierName } = useServerLabels()

const props = defineProps<{
  event: MmrAnimationEventResponse
  tiers: ClientRankTier[]
  /** Opened on save, before the server computed the move: `event` holds the current MMR. */
  pending?: boolean
}>()

// A full-screen moment: secondary messages wait for it to close.
holdScreen()

const emit = defineEmits<{ (e: 'close'): void }>()

type Phase = 'entry' | 'counting' | 'settled' | 'done'

/** Beat lengths, in ms. `swap` must outlast the badge-swap transition below. */
const TIMING = MMR_REVEAL_TIMING

const phase = ref<Phase>('entry')
const badgeIndex = ref(0)
const rankRevealed = ref(false)

const isProvisional = computed(() => props.event.eventType === 'provisional')

// A placement event never changes tier, so it is pinned to a single segment.
const segments = computed(() => {
  const { mmrBefore, mmrAfter, tierBeforeLevel, tierAfterLevel } = props.event
  const before = isProvisional.value ? tierAfterLevel : tierBeforeLevel
  return buildMmrBarSegments(mmrBefore, mmrAfter, props.tiers, {
    tierBeforeLevel: before,
    tierAfterLevel,
  })
})

const counter = useCountUp(() => props.event.mmrAfter, {
  from: props.event.mmrBefore,
  manual: true,
})
const displayMmr = counter.value
// The points won or lost count up with the rating itself, from 0 to the full swing:
// the gain is felt as it builds rather than dropped in at the end.
// It follows the rating's progress rather than its difference, so it lands exactly on
// mmrDelta even where that is not mmrAfter - mmrBefore (a shield, a floor).
const displayDelta = computed(() => {
  const { mmrBefore, mmrAfter, mmrDelta } = props.event
  if (mmrAfter === mmrBefore) return mmrDelta
  return Math.round((mmrDelta * (displayMmr.value - mmrBefore)) / (mmrAfter - mmrBefore))
})

const playback = useMmrBarPlayback(
  () => segments.value,
  {
    onSegmentStart: (segment) => onSegmentStart(segment),
    onTierCleared: (nextIndex) => swapBadge(nextIndex),
    onSettled: () => {
      phase.value = 'settled'
    },
    onDone: () => {
      phase.value = 'done'
    },
  },
  TIMING,
)
const { activeIndex, progressed, completed, resetting, instant } = playback

const reasonLabel = computed(() => {
  if (props.event.reason === 'match_cancelled') return t('mmrRevealAnimation.matchCancelled')
  if (props.event.reason === 'cascade') return t('mmrRevealAnimation.mmrRecalculation')
  return null
})

const badgeTier = computed(() => segments.value[badgeIndex.value]?.tier ?? null)
const badgeIconClass = computed(() => getTierIconClass(badgeTier.value))
const badgeTileClass = computed(() => getTierIconTileClass(badgeTier.value))

const badgeTierName = computed(() => {
  // The event's own tier names are a snapshot in the language of the match: they
  // only answer for a tier the ladder no longer holds.
  const fallback = badgeIndex.value === 0 ? props.event.tierBeforeName : props.event.tierAfterName
  return badgeTier.value ? tierName(badgeTier.value) : (fallback ?? '—')
})

const rankDirection = computed(() =>
  (props.event.tierAfterLevel ?? 0) >= (props.event.tierBeforeLevel ?? 0) ? 'up' : 'down',
)

const rankChangeText = computed(() =>
  rankDirection.value === 'up' ? t('mmrRevealAnimation.rankUp') : t('mmrRevealAnimation.rankDown'),
)

const rankChangeClass = computed(() =>
  rankDirection.value === 'up'
    ? 'bg-gold-container text-gold'
    : 'bg-error-container text-match-loss',
)

const mmrCounterClass = computed(() => {
  if (isProvisional.value) return 'text-default'
  if (phase.value === 'counting')
    return props.event.mmrDelta >= 0 ? 'text-match-win' : 'text-match-loss'
  return 'text-highlighted'
})

const encouragementClass = computed(() => {
  if (isProvisional.value) return 'text-muted'
  if (props.event.mmrDelta > 0) return 'text-match-win'
  if (props.event.mmrDelta < 0) return 'text-match-loss'
  return 'text-muted'
})

// The counter is re-targeted per segment so the number and the bar always agree,
// including across the tier boundaries a promotion travels over.
function onSegmentStart(segment: MmrBarSegment): void {
  phase.value = 'counting'
  counter.start({ from: segment.mmrFrom, to: segment.mmrTo, durationMs: TIMING.segment })
}

function swapBadge(index: number): void {
  badgeIndex.value = index
  rankRevealed.value = true
}

// The reveal runs to its end on its own — it is under three seconds, six across
// a rank change — so Escape only dismisses the settled card. Enter and Space are
// left to the focused Continue button, which already handles them.
function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape' && phase.value === 'done') emit('close')
}

// Moving the focus onto Continue makes Enter work without a keydown handler and
// keeps it out of the page still rendered behind the overlay.
const continueButton = useTemplateRef<HTMLButtonElement>('continueButton')
watch(phase, async (value) => {
  if (value !== 'done') return
  await nextTick()
  continueButton.value?.focus()
})

onMounted(() => {
  window.addEventListener('keydown', onKeydown)
  if (!props.pending) playback.play()
})
// The real event replaced the placeholder: the count starts from where it stood.
watch(
  () => props.pending,
  (pending) => {
    if (pending) return
    displayMmr.value = props.event.mmrBefore
    playback.play(0)
  },
)
onUnmounted(() => window.removeEventListener('keydown', onKeydown))
</script>

<style scoped>
.reveal-backdrop {
  background: color-mix(in srgb, var(--color-background) 88%, transparent);
  transition: background 1.2s ease-out;
}
.reveal-backdrop.is-counting {
  background: color-mix(in srgb, var(--color-background) 95%, transparent);
}

.reveal-card {
  animation: card-in 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}
.reveal-card.is-demoted {
  animation: card-shake 0.55s ease-in-out;
}

.badge-swap-leave-active {
  transition:
    opacity 0.3s,
    transform 0.3s;
}
.badge-swap-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.94);
}
.badge-swap-enter-active {
  animation: badge-in 0.45s cubic-bezier(0.22, 1, 0.36, 1);
}

.rank-up-text-enter-active {
  transition:
    opacity 0.3s,
    transform 0.3s;
}
.rank-up-text-enter-from {
  opacity: 0;
  transform: translateY(8px);
}

.fade-up-enter-active {
  transition:
    opacity 0.4s,
    transform 0.4s;
}
.fade-up-enter-from {
  opacity: 0;
  transform: translateY(8px);
}
.fade-up-leave-active {
  transition: opacity 0.2s;
}
.fade-up-leave-to {
  opacity: 0;
}

.delta-pop-enter-active {
  animation: delta-in 0.3s cubic-bezier(0.25, 1, 0.5, 1);
}

/* Waiting on the server: the delta breathes where it will land, no spinner. */
.delta-wait {
  animation: delta-wait 1.1s ease-in-out infinite;
}
@keyframes delta-wait {
  0%,
  100% {
    opacity: 0.35;
  }
  50% {
    opacity: 1;
  }
}

@keyframes card-in {
  0% {
    opacity: 0;
    transform: scale(0.96) translateY(12px);
  }
  100% {
    opacity: 1;
    transform: scale(1) translateY(0);
  }
}

@keyframes card-shake {
  0%,
  100% {
    transform: translateX(0);
  }
  20% {
    transform: translateX(-4px);
  }
  40% {
    transform: translateX(4px);
  }
  60% {
    transform: translateX(-2px);
  }
  80% {
    transform: translateX(1px);
  }
}

@keyframes badge-in {
  from {
    opacity: 0;
    transform: translateY(10px) scale(0.9);
  }
}

@keyframes delta-in {
  from {
    opacity: 0;
    transform: translateY(6px);
  }
}
</style>
