<template>
  <div class="notif-shell relative overflow-hidden rounded-xl" :class="{ 'is-armed': armed }">
    <!-- Revealed by the swipe, behind the card -->
    <div
      class="absolute inset-y-0 right-0 flex items-center justify-end pr-5 w-full rounded-xl notif-swipe-bg"
      :style="swipeBackgroundStyle"
      aria-hidden="true"
    >
      <i class="fas fa-trash text-white text-base notif-swipe-icon" :style="swipeIconStyle"></i>
    </div>

    <div
      ref="cardRef"
      :class="cardClasses"
      :style="cardStyle"
      role="button"
      tabindex="0"
      @click="handleClick"
      @keydown.enter.self.prevent="handleClick"
      @keydown.space.self.prevent="handleClick"
    >
      <div class="flex gap-3">
        <div
          class="notif-avatar"
          :style="{ background: `color-mix(in srgb, ${accent} 16%, transparent)`, color: accent }"
          aria-hidden="true"
        >
          <i :class="`fas ${icon}`"></i>
        </div>

        <div class="min-w-0 flex-1">
          <div class="flex items-start justify-between gap-2">
            <h3 class="notif-title font-semibold text-sm md:text-[0.95rem] leading-snug min-w-0">
              <span
                v-if="!props.notif.isRead"
                class="notif-dot"
                :style="{ background: accent }"
                aria-hidden="true"
              ></span>
              {{ title }}
            </h3>
            <div class="flex items-center gap-1 flex-shrink-0">
              <span class="text-[10px] md:text-xs opacity-55 whitespace-nowrap tabular-nums">
                {{ formatDate(props.notif.createdAt) }}
              </span>
              <UButton
                v-if="!blocking"
                icon="i-fa7-solid:xmark"
                color="neutral"
                variant="ghost"
                size="xs"
                class="notif-close rounded-full text-gray-400 hover:text-red-500 dark:hover:text-red-400 transition-colors"
                :title="t('notificationItem.deleteTitle')"
                :aria-label="t('notificationItem.deleteTitle')"
                @click="handleDelete"
              />
            </div>
          </div>

          <pre
            class="notif-message text-xs md:text-sm opacity-75 whitespace-pre-wrap mt-0.5"
            style="font-family: inherit"
            >{{ message }}</pre>

          <span v-if="blocking" class="notif-action-chip text-amber-700 dark:text-amber-300">
            <i class="fas fa-hourglass-half text-[10px]" aria-hidden="true"></i>
            {{ t('notificationItem.actionLabel') }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Notification } from '@/composables/notification/notification.service'
import { isBlocking, useNotificationService } from '@/composables/notification/notification.service'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { computed, ref, useTemplateRef } from 'vue'
import { useAppToast } from '@/composables/useAppToast'
import { useSwipe } from '@vueuse/core'
import { useNotificationText } from '@/composables/notification/notification.i18n'

const { t, locale } = useI18n()

const props = defineProps<{ notif: Notification }>()
const { renderTitle, renderMessage } = useNotificationText()

const title = computed(() => renderTitle(props.notif))
const message = computed(() => renderMessage(props.notif))
const { open, deleteNotification } = useNotificationService()
const router = useRouter()
const toast = useAppToast()

const cardRef = useTemplateRef<HTMLElement>('cardRef')
const swipeOffset = ref(0)
const isSnapping = ref(false)
const committed = ref(false)
/** Past the threshold: the release will delete. */
const armed = ref(false)
/** Settled on the first move of a gesture — a vertical drag must stay a scroll. */
const horizontal = ref<boolean | null>(null)

const SWIPE_THRESHOLD = 96
/** Past the threshold the card keeps moving, but grudgingly. */
const RESISTANCE = 0.35
const SNAP_BACK = 'transform 0.32s cubic-bezier(0.34, 1.56, 0.64, 1)'

const reducedMotion =
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

const blocking = computed(() => isBlocking(props.notif))
const canSwipe = computed(() => !blocking.value && !reducedMotion)

/** Type families: what the notification is about decides its icon and accent. */
const TYPE_STYLES: Record<string, { icon: string; accent: string }> = {
  MATCH_CREATED: { icon: 'fa-user-plus', accent: 'var(--ui-color-primary-400)' },
  MATCH_SCHEDULED: { icon: 'fa-calendar-day', accent: 'var(--ui-color-primary-400)' },
  MATCH_VALIDATION: { icon: 'fa-clipboard-check', accent: 'var(--color-amber-400)' },
  MATCH_SCORE_PROPOSAL: { icon: 'fa-pen-to-square', accent: 'var(--color-amber-400)' },
  MATCH_POST_DISPUTE: { icon: 'fa-flag', accent: 'var(--color-red-400)' },
  MATCH_DISPUTE_ESCALATED: { icon: 'fa-gavel', accent: 'var(--color-red-400)' },
  MATCH_MESSAGE: { icon: 'fa-comment-dots', accent: 'var(--color-sky-400)' },
  MATCH_RESULT_CORRECTED: { icon: 'fa-pen-to-square', accent: 'var(--color-sky-400)' },
  BADGE_AWARDED: { icon: 'fa-medal', accent: 'var(--color-yellow-400)' },
  BADGE_REVOKED: { icon: 'fa-medal', accent: 'var(--ui-color-neutral-400)' },
  ANNOUNCEMENT: { icon: 'fa-bullhorn', accent: 'var(--color-fuchsia-400)' },
  FAIR_PLAY_ALERT: { icon: 'fa-handshake-slash', accent: 'var(--color-amber-400)' },
  CHALLENGE_RECEIVED: { icon: 'fa-khanda', accent: 'var(--color-orange-400)' },
  CHALLENGE_UPDATED: { icon: 'fa-khanda', accent: 'var(--color-sky-400)' },
}
const FALLBACK_STYLE = { icon: 'fa-bell', accent: 'var(--ui-color-primary-400)' }

const typeStyle = computed(() => TYPE_STYLES[props.notif.type] ?? FALLBACK_STYLE)
const icon = computed(() => typeStyle.value.icon)
const accent = computed(() => typeStyle.value.accent)

const cardTransition = computed(() => {
  if (committed.value) return 'transform 0.24s ease-in'
  return isSnapping.value ? SNAP_BACK : 'none'
})

const cardStyle = computed(() => ({
  transform: committed.value
    ? 'translateX(-110%)'
    : `translateX(${-Math.max(0, swipeOffset.value)}px)`,
  transition: cardTransition.value,
}))

const swipeProgress = computed(() => Math.min(Math.max(0, swipeOffset.value) / SWIPE_THRESHOLD, 1))

const swipeBackgroundStyle = computed(() => ({
  opacity: String(Math.min(1, swipeProgress.value * 1.3)),
  // Grey while the gesture is undecided, red once releasing would delete
  background: armed.value ? 'var(--color-red-500)' : 'var(--ui-color-neutral-500)',
  transition: 'background 0.18s ease',
}))

const swipeIconStyle = computed(() => ({
  transform: `scale(${armed.value ? 1.15 : 0.85 + swipeProgress.value * 0.15})`,
  transition: 'transform 0.18s cubic-bezier(0.34, 1.56, 0.64, 1)',
}))

const { lengthX, lengthY } = useSwipe(cardRef, {
  onSwipeStart() {
    horizontal.value = null
    committed.value = false
  },
  onSwipe() {
    if (!canSwipe.value) return
    // Let a vertical drag scroll the list instead of peeling the card open
    if (horizontal.value === null) {
      if (Math.abs(lengthX.value) < 6 && Math.abs(lengthY.value) < 6) return
      horizontal.value = Math.abs(lengthX.value) > Math.abs(lengthY.value)
    }
    if (!horizontal.value) return

    isSnapping.value = false
    const raw = Math.max(0, lengthX.value)
    swipeOffset.value =
      raw > SWIPE_THRESHOLD ? SWIPE_THRESHOLD + (raw - SWIPE_THRESHOLD) * RESISTANCE : raw

    const nowArmed = raw > SWIPE_THRESHOLD
    if (nowArmed !== armed.value) {
      armed.value = nowArmed
      if (nowArmed) navigator.vibrate?.(10)
    }
  },
  onSwipeEnd() {
    if (!canSwipe.value || !horizontal.value) return
    if (armed.value) {
      // Fly out first, then let the list collapse the row behind it
      committed.value = true
      void handleDelete(new Event('swipe'))
    } else {
      isSnapping.value = true
      swipeOffset.value = 0
    }
    armed.value = false
    horizontal.value = null
  },
})

const emit = defineEmits<{
  click: []
}>()

function formatDate(date: Date): string {
  const now = new Date()
  const diff = now.getTime() - date.getTime()
  const seconds = Math.floor(diff / 1000)
  const minutes = Math.floor(seconds / 60)
  const hours = Math.floor(minutes / 60)
  const days = Math.floor(hours / 24)

  if (seconds < 60) return t('notificationItem.date.justNow')
  if (minutes < 60) return t('notificationItem.date.minutesAgo', { minutes })
  if (hours < 24) return t('notificationItem.date.hoursAgo', { hours })
  if (days < 7) return t('notificationItem.date.daysAgo', { days })

  // Full format for older notifications
  return date.toLocaleDateString(locale.value, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function handleClick() {
  emit('click')
  open(props.notif, router)
}

async function handleDelete(event: Event) {
  event.stopPropagation()
  try {
    await deleteNotification(props.notif.id)
    toast.add({
      severity: 'success',
      summary: t('notificationItem.toast.deleted'),
      life: 2000,
    })
  } catch (error) {
    committed.value = false
    isSnapping.value = true
    swipeOffset.value = 0
    const message = error instanceof Error ? error.message : t('notificationItem.toast.deleteError')
    toast.add({
      severity: 'error',
      summary: t('notificationItem.toast.error'),
      detail: message,
      life: 3000,
    })
  }
}

const cardClasses = computed(() => [
  // Same surface as the app's cards: the border matches the background until hovered.
  'notif-card relative p-3 rounded-xl border border-gray-800 hover:border-gray-700 cursor-pointer select-none',
  props.notif.isRead ? 'bg-gray-800/80' : 'bg-gray-800',
  blocking.value ? 'notif-card--blocking' : '',
])
</script>

<style scoped>
.notif-card {
  transition:
    box-shadow 0.2s ease,
    border-color 0.2s ease;
  will-change: transform;
}

.notif-card:hover {
  box-shadow: 0 10px 24px -14px rgb(0 0 0 / 0.6);
}

/* A notification waiting on the player keeps its accent around the whole card. */
.notif-card--blocking {
  border-color: color-mix(in srgb, var(--color-amber-400) 45%, transparent);
}

.notif-card--blocking:hover {
  border-color: color-mix(in srgb, var(--color-amber-400) 70%, transparent);
}

.notif-card:focus-visible {
  outline: 2px solid var(--ui-primary);
  outline-offset: 2px;
}

.notif-avatar {
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  width: 2rem;
  height: 2rem;
  border-radius: 999px;
  font-size: 0.8rem;
}

.notif-dot {
  display: inline-block;
  width: 6px;
  height: 6px;
  border-radius: 999px;
  margin-right: 0.35rem;
  vertical-align: middle;
}

.notif-action-chip {
  display: inline-flex;
  align-items: center;
  gap: 0.25rem;
  margin-top: 0.4rem;
  padding: 0.125rem 0.5rem;
  border-radius: 999px;
  font-size: 0.6875rem;
  font-weight: 600;
  background: color-mix(in srgb, var(--color-amber-400) 18%, transparent);
}

.notif-close {
  opacity: 0;
  transition: opacity 0.15s ease;
}

.notif-shell:hover .notif-close,
.notif-close:focus-visible {
  opacity: 1;
}

/* Touch has no hover: the button would never appear otherwise (swipe still works) */
@media (hover: none) {
  .notif-close {
    opacity: 0.6;
  }
}

@media (prefers-reduced-motion: reduce) {
  .notif-card,
  .notif-swipe-bg,
  .notif-swipe-icon {
    transition: none !important;
  }
}
</style>
