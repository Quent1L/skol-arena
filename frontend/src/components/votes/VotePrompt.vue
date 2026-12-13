<template>
  <Transition
    enter-active-class="transition duration-[420ms] ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-opacity motion-reduce:duration-150"
    enter-from-class="translate-y-6 scale-95 opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100"
    leave-active-class="transition duration-200 ease-in motion-reduce:transition-opacity"
    leave-to-class="translate-y-2 scale-[0.97] opacity-0 motion-reduce:translate-y-0 motion-reduce:scale-100"
  >
    <!-- Lighter surface and a shadow, an exception to the flat cards: it floats over lists
         of those same cards and would blend into them otherwise.
         Bottom-right and able to hold buttons: the app toaster is top-right and
         useAppToast drops non-error toasts on phones. -->
    <div
      v-if="visible && current"
      ref="cardRef"
      class="vote-prompt fixed inset-x-4 touch-none z-50 flex origin-bottom flex-col gap-2 overflow-hidden rounded-xl border border-primary/35 bg-surface-container-high p-3 shadow-xl shadow-background/80 sm:left-auto sm:right-4 sm:w-96 sm:origin-bottom-right"
      :class="{ 'above-nav': hasBottomNav, 'pt-4': step !== 'thanks' }"
      :style="swipeStyle"
      role="dialog"
      :aria-label="t('votePrompt.label')"
      data-testid="vote-prompt"
      @pointerdown="frozen = true"
      @focusin="frozen = true"
      @mouseenter="hovered = true"
      @mouseleave="hovered = false"
    >
      <!-- Flush with the top edge: the card's overflow clips it to the rounded corners. -->
      <UProgress
        v-if="step !== 'thanks' && !engaged"
        :model-value="(remaining / duration) * 100"
        size="sm"
        class="absolute inset-x-0 top-0 motion-reduce:opacity-40"
        :ui="{
          base: 'rounded-none bg-surface-container-highest',
          indicator: 'rounded-none motion-reduce:transition-none',
        }"
        data-testid="vote-prompt-progress"
      />

      <output v-if="step === 'thanks'" class="block text-sm font-medium text-highlighted">{{
        t('votePrompt.thanks')
      }}</output>

      <template v-else>
        <div class="flex items-center justify-between gap-2">
          <!-- Right after entering a match, this card replaces the "match saved" toast. -->
          <p
            v-if="justSaved"
            class="flex items-center gap-1.5 text-xs font-semibold text-success"
            data-testid="vote-prompt-saved"
          >
            <UIcon name="i-fa7-solid:circle-check" class="size-3.5" />
            {{ t('votePrompt.matchSaved') }}
          </p>
          <p v-else class="font-headline font-bold text-highlighted">{{ question }}</p>

          <div class="flex shrink-0 items-center gap-1">
            <span
              v-if="hasTwoSteps"
              class="rounded-full bg-surface-container-highest px-2 py-0.5 text-xs font-semibold tabular-nums text-default"
              data-testid="vote-prompt-step"
              >{{ step === 'mvp' ? 1 : 2 }}/2</span
            >
            <UButton
              icon="i-fa7-solid:xmark"
              color="neutral"
              variant="ghost"
              size="md"
              :aria-label="t('common.close')"
              data-testid="vote-prompt-close"
              @click="end('dismissed')"
            />
          </div>
        </div>

        <p v-if="justSaved" class="font-headline font-bold text-highlighted">{{ question }}</p>

        <template v-if="step === 'mvp'">
          <div class="flex flex-wrap gap-2">
            <UButton
              v-for="id in prompt.mvpCandidateIds"
              :key="id"
              color="neutral"
              variant="outline"
              size="md"
              class="rounded-full bg-surface-container-low py-2 pl-3 pr-4"
              :disabled="busy"
              :data-testid="`vote-prompt-mvp-${id}`"
              @click="pickMvp(id)"
            >
              <template #leading>
                <PlayerAvatar :name="nameOf(id)" :player-id="id" size="sm" />
              </template>
              {{ nameOf(id) }}
            </UButton>
          </div>
          <UButton
            :label="t('votePrompt.skip')"
            trailing-icon="i-fa7-solid:arrow-right"
            variant="link"
            color="neutral"
            size="sm"
            class="self-end"
            data-testid="vote-prompt-skip"
            @click="skipMvp"
          />
        </template>

        <!-- One line: the 👍 and the way to the full vote are the same choice. -->
        <div v-else class="flex flex-wrap items-center justify-between gap-2">
          <UButton
            icon="i-fa7-solid:thumbs-up"
            :label="t('matchVotes.fairPlay.up')"
            size="md"
            class="rounded-full"
            :disabled="busy"
            data-testid="vote-prompt-thumbs-up"
            @click="thumbsUp"
          />
          <UButton
            :label="t('votePrompt.moreOptions')"
            trailing-icon="i-fa7-solid:arrow-right"
            variant="link"
            color="neutral"
            size="sm"
            class="shrink-0 whitespace-nowrap"
            :to="`/matches/${prompt.matchId}#fair-play`"
            data-testid="vote-prompt-more"
            @click="end('skipped')"
          />
        </div>
      </template>
    </div>
  </Transition>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import type { VotePromptOutcome } from '@skol-arena/shared/types/index'
import { votesApi } from '@/composables/votes/votes.api'
import { useVotePrompt } from '@/composables/votes/useVotePrompt'
import { screenTakenOver, waitForFreeScreen } from '@/composables/useScreenTakeover'
import { onWsEvent } from '@/composables/notification/notification.socket'
import { useBottomNavPresence } from '@/composables/ui/useBottomNav'
import { useViewport } from '@/composables/useViewport'
import { useIntervalFn, useNow, useSwipe } from '@vueuse/core'
import { useRoute } from 'vue-router'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { playersById } from './vote-players'

/**
 * The post-match vote card, MVP first then fair-play 👍. Never a 👎 here: a negative
 * vote stays a deliberate act on the match page. Closing it, or leaving it alone for
 * `idleMs`, ends it without a trace.
 */
const props = withDefaults(
  defineProps<{
    /** Countdown per step; defaults to longer on phones, where reading comes before any tap. */
    idleMs?: number
    settleMs?: number
    thanksMs?: number
    notificationDelayMs?: number
  }>(),
  { idleMs: undefined, settleMs: 800, thanksMs: 1500, notificationDelayMs: 1500 },
)

const { t } = useI18n()
const hasBottomNav = useBottomNavPresence()
const { isMobile } = useViewport()
const { current, offerPending, markShown, finish } = useVotePrompt()

type Step = 'mvp' | 'fairPlay' | 'thanks'
const step = ref<Step>('mvp')
const busy = ref(false)
const settled = ref(false)

const prompt = computed(() => current.value!.prompt)
const players = computed(() => playersById(current.value?.prompt.sides ?? []))
const nameOf = (id: string) => players.value.get(id)?.displayName ?? '?'
// The card only shows on the page of the match's tournament, where the question makes
// sense. Elsewhere it waits — unrecorded — until the player opens that tournament, as
// long as the match is still recent enough to vote on it.
const TOURNAMENT_ROUTES = new Set(['tournament-detail', 'tournament-tab'])
const route = useRoute()
const now = useNow({ scheduler: (cb) => useIntervalFn(cb, 30_000) })
const onTournamentPage = computed(
  () =>
    TOURNAMENT_ROUTES.has(String(route.name ?? '')) &&
    route.params.id === current.value?.prompt.tournamentId,
)
const expired = computed(
  () => !!current.value && current.value.prompt.expiresAt.getTime() <= now.value.getTime(),
)
watch(expired, (isExpired) => isExpired && end('expired'))
const visible = computed(
  () =>
    !!current.value &&
    settled.value &&
    !screenTakenOver.value &&
    onTournamentPage.value &&
    !expired.value,
)

const fairPlayQuestion = computed(() =>
  prompt.value.fairPlayTargetIds.length > 1
    ? t('votePrompt.fairPlayTeamQuestion')
    : t('votePrompt.fairPlayQuestion', { name: nameOf(prompt.value.fairPlayTargetIds[0] ?? '') }),
)

const question = computed(() =>
  step.value === 'mvp' ? t('votePrompt.mvpQuestion') : fairPlayQuestion.value,
)
const justSaved = computed(() => current.value?.source === 'entry')
const hasTwoSteps = computed(
  () => prompt.value.mvpCandidateIds.length > 0 && prompt.value.fairPlayTargetIds.length > 0,
)

// ── Inactivity ──────────────────────────────────────────────────────────
// Counts down like a Nuxt UI toast, and stops counting:
// - while hovered (desktop), or while a full-screen moment covers the card;
// - while the app is in the background — a text message must not eat the time left;
// - for good once a finger or the keyboard touches the card: the player is on it;
// - for good once the player moved past the first step: they answered, nothing to
//   rush any more, so the second step has no gauge at all.
const TICK_MS = 100
const duration = computed(() => props.idleMs ?? (isMobile.value ? 12_000 : 7_000))
const remaining = ref(duration.value)
const hovered = ref(false)
const frozen = ref(false)
const engaged = ref(false)
const pageVisible = ref(document.visibilityState !== 'hidden')
const running = computed(
  () =>
    visible.value &&
    pageVisible.value &&
    !hovered.value &&
    !frozen.value &&
    !engaged.value &&
    step.value !== 'thanks',
)
let ticker: ReturnType<typeof setInterval> | undefined

function restartGauge() {
  remaining.value = duration.value
  frozen.value = false
  engaged.value = false
}

watch(
  running,
  (on) => {
    clearInterval(ticker)
    if (!on) return
    ticker = setInterval(() => {
      remaining.value -= TICK_MS
      if (remaining.value <= 0) end('expired')
    }, TICK_MS)
  },
  { immediate: true },
)

// ── Swipe to dismiss ───────────────────────────────────────────────────
// The gauge is not the only way out: a sideways or downward swipe closes the card.
// `touch-none` on the card keeps a swipe from also scrolling the page underneath.
const SWIPE_DISMISS_PX = 80
const cardRef = ref<HTMLElement | null>(null)
const { isSwiping, lengthX } = useSwipe(cardRef, {
  threshold: 10,
  onSwipeEnd(_event, direction) {
    if (Math.abs(lengthX.value) > SWIPE_DISMISS_PX || direction === 'down') end('dismissed')
  },
})
const swipeStyle = computed(() =>
  isSwiping.value
    ? { transform: `translateX(${-lengthX.value}px)`, transition: 'none' }
    : undefined,
)

// ── Flow ────────────────────────────────────────────────────────────────
/** Whether a vote cast from this card went through: then it ended as `voted`, however closed. */
let votedAny = false

function end(outcome: VotePromptOutcome) {
  clearInterval(ticker)
  void finish(votedAny ? 'voted' : outcome)
}

function next() {
  if (step.value === 'mvp' && prompt.value.fairPlayTargetIds.length > 0) {
    step.value = 'fairPlay'
    engaged.value = true
    return
  }
  step.value = 'thanks'
  setTimeout(() => end('skipped'), props.thanksMs)
}

async function vote(call: () => Promise<unknown>) {
  busy.value = true
  try {
    await call()
    votedAny = true
  } catch {
    // A refused vote (window closed, limit) just moves on: the match page explains it.
  } finally {
    busy.value = false
  }
  next()
}

const pickMvp = (id: string) => vote(() => votesApi.castMvp(prompt.value.matchId, id))
function skipMvp() {
  if (prompt.value.fairPlayTargetIds.length > 0) next()
  else end('skipped')
}
function thumbsUp() {
  const { matchId, fairPlayTargetIds } = prompt.value
  return vote(() =>
    fairPlayTargetIds.length > 1
      ? votesApi.castFairPlayTeamUp(matchId)
      : votesApi.castFairPlay(matchId, fairPlayTargetIds[0]!, { value: 'up' }),
  )
}

// ── Lifecycle ───────────────────────────────────────────────────────────
// Settles again on every arrival on the tournament page: the page holds the screen while
// it finds out whether an MMR reveal is pending, and the card waits for it to be free
// rather than flash in just before the reveal.
let settleRun = 0
async function settle() {
  const run = ++settleRun
  settled.value = false
  if (!current.value || !onTournamentPage.value) return
  await waitForFreeScreen(props.settleMs)
  if (run === settleRun) settled.value = true
}

watch(
  () => current.value?.prompt.matchId,
  (id) => {
    votedAny = false
    if (id) step.value = current.value!.prompt.mvpCandidateIds.length > 0 ? 'mvp' : 'fairPlay'
    void settle()
  },
  { immediate: true },
)
watch(onTournamentPage, () => void settle())

// "Shown" means on screen, not merely loaded: a prompt waiting for its tournament page
// can still be offered later.
let shownMatchId: string | null = null
watch(visible, (isVisible) => {
  const id = current.value?.prompt.matchId ?? null
  if (!isVisible || !id || id === shownMatchId) return
  shownMatchId = id
  restartGauge()
  markShown()
})

function onVisibility() {
  pageVisible.value = document.visibilityState !== 'hidden'
  if (pageVisible.value) void offerPending()
}
// A match someone else just entered with this player: ask now, not at the next opening.
// Delayed a little so the match is readable and its other notifications have landed.
const MATCH_NOTIFICATIONS = new Set(['MATCH_CREATED', 'MATCH_VALIDATION'])
let notificationTimer: ReturnType<typeof setTimeout> | undefined
const offNotification = onWsEvent('new_notification', (payload) => {
  if (!MATCH_NOTIFICATIONS.has((payload as { type?: string })?.type ?? '')) return
  clearTimeout(notificationTimer)
  notificationTimer = setTimeout(() => void offerPending(), props.notificationDelayMs)
})
onMounted(() => {
  void offerPending()
  document.addEventListener('visibilitychange', onVisibility)
})
onUnmounted(() => {
  clearInterval(ticker)
  clearTimeout(notificationTimer)
  offNotification()
  document.removeEventListener('visibilitychange', onVisibility)
})
</script>

<style scoped>
/* Clear of the home indicator; above a mobile bottom nav (same height contract as
   MobileBottomNav) so the player can keep navigating without answering. The extra
   1.75rem clears the "Create" button, which sticks out 14px above the nav. */
.vote-prompt {
  bottom: calc(1rem + env(safe-area-inset-bottom));
}

.vote-prompt.above-nav {
  bottom: calc(5.25rem + env(safe-area-inset-bottom));
}
</style>
