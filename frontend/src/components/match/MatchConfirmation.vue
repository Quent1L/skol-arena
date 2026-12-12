<template>
  <SurfacePanel v-if="shouldShowConfirmation">
    <template #header>
      <SectionHeader :icon="panelIcon" :title="panelTitle" />
    </template>

    <div class="space-y-4">
      <!-- Validation mode + progress: the per-player detail lives in the scoreboard above,
           next to the names, so this panel only carries the aggregate. -->
      <div class="flex flex-wrap items-center gap-2">
        <span
          v-if="match.tournament?.validationMode"
          class="font-label inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-bold"
          :class="validationModeBannerClass"
        >
          <i :class="['fa', validationModeIcon]" aria-hidden="true" />
          {{ validationModeMessage }}
        </span>

        <!-- Once the result is settled the count says nothing: what is left to decide is
             whether someone contests it, and how long they still have to do so. -->
        <span
          v-if="totalPlayers > 0 && !isFinalized && !isDisputed"
          class="font-label inline-flex items-center gap-1.5 rounded-full border border-outline-variant bg-background px-2.5 py-1 text-xs font-bold text-muted"
        >
          <i class="fa fa-user-check" aria-hidden="true" />
          {{
            t('matchConfirmation.validatedCount', {
              confirmed: confirmedCount,
              total: totalPlayers,
            })
          }}
        </span>

        <span
          v-if="isFinalized"
          class="font-label inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold-container px-2.5 py-1 text-[11px] font-bold text-gold"
        >
          <i class="fa fa-clock" aria-hidden="true" />
          {{ t('matchConfirmation.postDisputeWindow', { time: postDisputeTimeRemaining }) }}
        </span>
      </div>

      <!-- Contested: nothing moves until the entry is corrected or an organizer decides -->
      <div
        v-if="isDisputed"
        class="space-y-3 rounded-xl border border-gold/40 bg-amber-400/[0.08] p-3"
      >
        <div class="flex items-center gap-2 text-sm font-semibold text-gold">
          <i class="fa fa-gavel" aria-hidden="true" />
          {{ t('matchConfirmation.awaitingArbitration') }}
        </div>
        <p class="text-sm text-white/70">
          {{ t('matchConfirmation.awaitingArbitrationHint') }}
        </p>
        <UButton
          v-if="canUserEditResult"
          color="warning"
          variant="outline"
          :label="t('matchConfirmation.fixMyEntryBtn')"
          icon="i-fa7-solid:pen"
          @click="emit('editResult')"
          size="md"
        />
      </div>

      <!-- Deadline. Gone once disputed: the result no longer validates on its own, so a
           countdown would read as a threat that does not exist. -->
      <div
        v-if="match.confirmationDeadline && !isDisputed"
        class="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
      >
        <span class="font-label text-xs text-muted">
          {{ t('matchConfirmation.deadlineLabel') }}
        </span>
        <span class="font-semibold text-white/90">{{
          formatDate(match.confirmationDeadline)
        }}</span>
        <span
          class="font-label inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-bold tabular-nums"
          :class="
            isExpired
              ? 'border-match-loss/30 bg-match-loss/15 text-match-loss'
              : 'border-gold/40 bg-gold-container text-gold'
          "
        >
          <i class="fa fa-clock" aria-hidden="true" />
          {{ isExpired ? t('matchConfirmation.expired') : timeRemaining }}
        </span>
      </div>

      <!-- Actions on a settled result: contest it, or take that contestation back. The
           reason and every change of mind are recorded in the thread below. -->
      <div v-if="isFinalized" class="space-y-3 border-t border-outline-variant pt-4">
        <div
          v-if="myPostDispute"
          class="space-y-3 rounded-xl border border-match-loss/30 bg-background p-3"
        >
          <div class="flex items-center gap-2">
            <i class="fa fa-flag text-lg text-match-loss" aria-hidden="true" />
            <span class="text-sm text-white/80">{{ t('matchConfirmation.userPostDisputed') }}</span>
          </div>

          <UButton
            color="success"
            :label="t('matchConfirmation.withdrawPostDisputeBtn')"
            icon="i-fa7-solid:rotate-left"
            :loading="responding"
            :disabled="responding"
            @click="openResponseDialog('agree')"
            size="md"
          />
        </div>

        <div v-else-if="canPostDispute">
          <p class="mb-3 text-sm text-white/70">
            {{ t('matchConfirmation.postDisputeQuestion') }}
          </p>
          <UButton
            color="error"
            variant="outline"
            :label="t('matchConfirmation.postDisputeBtn')"
            icon="i-fa7-solid:flag"
            :loading="responding"
            :disabled="responding"
            @click="openResponseDialog('dispute')"
            size="lg"
          />
        </div>
      </div>

      <!-- Actions for the logged-in player -->
      <div
        v-else-if="canUserRespond"
        class="space-y-3 border-t border-outline-variant pt-4"
        :class="{ 'max-sm:border-t-0 max-sm:pt-0': !userResponse }"
      >
        <!-- On a phone the question is the reason the player opened the page, so it rides
             a bar fixed to the bottom edge, in thumb reach whatever the scroll. Accepting
             is the common path and leads; disputing stays one tap away without competing. -->
        <template v-if="!userResponse">
          <!-- In-flow marker: the page reserves room at its bottom while the bar is up. -->
          <span data-action-bar hidden />
          <!-- Teleported on a phone: the panel's backdrop-filter and overflow would
               otherwise trap a fixed element inside it. -->
          <Teleport to="body" :disabled="!isPhone">
            <div
              class="max-sm:fixed max-sm:inset-x-0 max-sm:bottom-0 max-sm:z-30 max-sm:border-t max-sm:border-outline-variant max-sm:bg-background max-sm:px-4 max-sm:pt-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))] max-sm:shadow-[0_-8px_24px_rgb(0_0_0/0.35)]"
            >
              <p class="mb-3 text-sm text-white/70 max-sm:mb-2">
                {{ t('matchConfirmation.questionConfirmResult') }}
              </p>

              <!-- The slide is the confirmation: no dialog to accept, so the warning it
                   carried sits under the question instead. -->
              <p class="mb-3 text-xs text-muted max-sm:mb-2">
                {{ t('matchConfirmation.confirmationIrreversible') }}
              </p>

              <!-- On a phone the slide sits bottom right, under the thumb; it still leads
                   in the reading order. -->
              <div class="flex items-center gap-3 max-sm:flex-row-reverse">
                <SlideConfirm
                  :label="t('matchConfirmation.slideToAccept')"
                  :disabled="responding && responseIntent === 'dispute'"
                  :on-confirm="acceptResult"
                  class="flex-[3] sm:w-72 sm:flex-none"
                />
                <UButton
                  color="neutral"
                  variant="outline"
                  :label="t('matchConfirmation.disputeBtn')"
                  icon="i-fa7-solid:xmark"
                  :loading="responding && responseIntent === 'dispute'"
                  :disabled="responding"
                  @click="openResponseDialog('dispute')"
                  class="min-h-11 flex-[2] justify-center sm:flex-none"
                  size="lg"
                />
              </div>
            </div>
          </Teleport>
        </template>

        <div
          v-else
          class="space-y-3 rounded-xl border bg-background p-3"
          :class="userResponse.isConfirmed ? 'border-match-win/30' : 'border-match-loss/30'"
        >
          <div class="flex items-center gap-2">
            <i
              class="fa text-lg"
              :class="
                userResponse.isConfirmed
                  ? 'fa-check-circle text-match-win'
                  : 'fa-times-circle text-match-loss'
              "
              aria-hidden="true"
            />
            <span class="text-sm text-white/80">
              {{
                userResponse.isConfirmed
                  ? t('matchConfirmation.userAccepted')
                  : t('matchConfirmation.userDisputed')
              }}
            </span>
          </div>

          <UButton
            v-if="canWithdrawDispute"
            color="success"
            :label="t('matchConfirmation.withdrawDisputeBtn')"
            icon="i-fa7-solid:check"
            :loading="responding"
            :disabled="responding"
            @click="openResponseDialog('agree')"
            size="md"
          />
        </div>
      </div>
    </div>

    <!-- Response dialog. Inside the panel root so the component stays single-root: the
         parent applies its reveal animation to it, and a hidden panel leaves no gap. -->
    <UModal
      v-model:open="responseDialogVisible"
      :title="responseIntent === 'agree' ? acceptDialogTitle : disputeDialogTitle"
      :ui="{ content: 'sm:max-w-md', footer: 'justify-end' }"
    >
      <template #body>
        <div class="space-y-4">
          <div v-if="responseIntent === 'dispute'" class="space-y-4">
            <div>
              <label for="disputeReason" class="block text-sm font-medium mb-2">
                {{ t('matchConfirmation.disputeReasonLabel') }}
              </label>
              <UTextarea
                id="disputeReason"
                v-model="disputeReason"
                :rows="3"
                :placeholder="t('matchConfirmation.disputeReasonPlaceholder')"
                size="xl"
                class="w-full"
              />
            </div>

            <div class="rounded-xl bg-background p-3 text-sm text-white/70">
              <i class="fa fa-info-circle mr-2" aria-hidden="true"></i>
              {{ disputeDialogHint }}
            </div>
          </div>

          <div v-else class="text-sm text-white/70">
            {{ acceptDialogHint }}
          </div>
        </div>
      </template>
      <template #footer>
        <UButton
          color="neutral"
          variant="soft"
          :label="t('common.cancel')"
          @click="responseDialogVisible = false"
          size="lg"
        />
        <UButton
          :label="
            responseIntent === 'agree'
              ? t('matchConfirmation.confirmAcceptanceBtn')
              : t('matchConfirmation.submitDisputeBtn')
          "
          :color="responseIntent === 'agree' ? 'primary' : 'error'"
          :icon="responseIntent === 'agree' ? 'i-fa7-solid:check' : 'i-fa7-solid:flag'"
          :loading="responding"
          @click="submitResponse"
          size="lg"
        />
      </template>
    </UModal>
  </SurfacePanel>
</template>

<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { POST_FINALIZATION_DISPUTE_DAYS, type ClientMatchDetail } from '@skol-arena/shared'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import SurfacePanel from '@/components/ui/SurfacePanel.vue'
import SlideConfirm from '@/components/ui/SlideConfirm.vue'
import { buildConfirmationStatusMap } from '@/composables/match/match-confirmation-status'
import { formatDistanceToNow } from 'date-fns'
import { dateFnsLocaleFor } from '@/utils/DateFnsLocale'
import { useViewport } from '@/composables/useViewport'

interface Props {
  match: ClientMatchDetail
  currentUserId?: string
  responding?: boolean
}

interface Emits {
  (event: 'respond', data: { type: 'agree' | 'dispute'; reason?: string }): void
  (event: 'editResult'): void
}

const props = defineProps<Props>()
const emit = defineEmits<Emits>()

const { t, locale } = useI18n()
const { width } = useViewport()

/** Same 640px edge as the `max-sm:` classes that pin the response bar. */
const isPhone = computed(() => width.value < 640)

const responseDialogVisible = ref(false)
const responseIntent = ref<'agree' | 'dispute'>('agree')
const disputeReason = ref('')

// The score used to be repeated here; the hero scoreboard sits directly above, so this
// panel is now only about who has validated and what happens next.
const shouldShowConfirmation = computed(() => {
  if (['reported', 'disputed'].includes(props.match.status)) return true
  // A settled result is not the end of the conversation: while the dispute window is
  // open this panel keeps carrying the player's options, rather than a second one
  // duplicating them elsewhere on the page.
  return isPostDisputeWindowOpen.value && (canPostDispute.value || myPostDispute.value !== null)
})

const isDisputed = computed(() => props.match.status === 'disputed')

const isFinalized = computed(() => props.match.status === 'finalized')

const panelTitle = computed(() =>
  isFinalized.value ? t('matchConfirmation.postPanelTitle') : t('matchConfirmation.title'),
)

const panelIcon = computed(() => (isFinalized.value ? 'fa fa-flag' : 'fa fa-check-circle'))

const confirmations = computed(() =>
  (props.match.confirmations ?? []).filter((c) => !c.isPostFinalization),
)

const participants = computed(() => {
  return props.match.sides.flatMap((side) =>
    side.players.map((p) => ({ playerId: p.id, sidePosition: side.position })),
  )
})

/** Same map the scoreboard paints per player, so the counter can never disagree with it. */
const statusMap = computed(() => buildConfirmationStatusMap(props.match))

const totalPlayers = computed(() => statusMap.value.size)

const confirmedCount = computed(
  () => [...statusMap.value.values()].filter((s) => s === 'confirmed').length,
)

const userResponse = computed(() => {
  if (!props.currentUserId) return null
  const confirmation = confirmations.value.find((c) => c.playerId === props.currentUserId)
  if (!confirmation || (!confirmation.isConfirmed && !confirmation.isContested)) return null
  return confirmation
})

const canUserRespond = computed(() => {
  if (!props.currentUserId) return false
  return participants.value.some((p) => p.playerId === props.currentUserId)
})

/**
 * A player who contested keeps the last word: after the discussion they may accept the
 * entry, which withdraws their contestation and re-opens the validation round.
 */
const canWithdrawDispute = computed(() => {
  return isDisputed.value && userResponse.value?.isContested === true
})

/**
 * A result settled by the timer or by trust can still be contested for a few days. A
 * consensus is everyone's own signature and an override is an organizer's decision:
 * neither reopens.
 */
const isPostDisputeWindowOpen = computed(() => {
  if (!isFinalized.value) return false

  const mode = props.match.tournament?.validationMode
  if (mode !== 'auto' && mode !== 'none') return false

  const reason = props.match.result?.finalizationReason
  if (reason !== 'auto_validation' && reason !== 'trust_score') return false

  const deadline = postDisputeDeadline.value
  return deadline !== null && deadline.getTime() > Date.now()
})

const postDisputeDeadline = computed(() => {
  const finalizedAt = props.match.result?.finalizedAt
  if (!finalizedAt) return null

  const deadline = new Date(finalizedAt)
  deadline.setDate(deadline.getDate() + POST_FINALIZATION_DISPUTE_DAYS)
  return deadline
})

const postDisputeTimeRemaining = computed(() => {
  const deadline = postDisputeDeadline.value
  if (!deadline) return ''
  // A bare distance, not a suffixed one: "in 7 days" would read as the moment the
  // contestation opens rather than the moment it closes.
  return formatDistanceToNow(deadline, { locale: dateFnsLocaleFor(locale.value) })
})

/** The contestation this player currently has on the record, if any. */
const myPostDispute = computed(() => {
  if (!props.currentUserId) return null
  const found = (props.match.confirmations ?? []).find(
    (c) => c.isPostFinalization && c.playerId === props.currentUserId,
  )
  return found ?? null
})

/**
 * Contesting your own entry makes no sense — correcting it does, and the author has the
 * cancel action for that.
 */
const canPostDispute = computed(() => {
  if (!isPostDisputeWindowOpen.value || !props.currentUserId) return false
  if (!participants.value.some((p) => p.playerId === props.currentUserId)) return false
  if (props.match.result?.reportedBy === props.currentUserId) return false
  return myPostDispute.value === null
})

const isWithdrawing = computed(
  () =>
    responseIntent.value === 'agree' && (canWithdrawDispute.value || myPostDispute.value !== null),
)

const acceptDialogTitle = computed(() => {
  if (myPostDispute.value) return t('matchConfirmation.withdrawPostDisputeTitle')
  return isWithdrawing.value
    ? t('matchConfirmation.withdrawDisputeTitle')
    : t('matchConfirmation.dialogAcceptTitle')
})

const acceptDialogHint = computed(() => {
  if (myPostDispute.value) return t('matchConfirmation.withdrawPostDisputeHint')
  return isWithdrawing.value
    ? t('matchConfirmation.withdrawHint')
    : t('matchConfirmation.confirmationIrreversible')
})

const disputeDialogTitle = computed(() =>
  isFinalized.value
    ? t('matchConfirmation.postDisputeTitle')
    : t('matchConfirmation.dialogDisputeTitle'),
)

const disputeDialogHint = computed(() =>
  isFinalized.value ? t('matchConfirmation.postDisputeHint') : t('matchConfirmation.disputeHint'),
)

/**
 * Only the author of the entry can fix it, and only while it is not finalized.
 */
const canUserEditResult = computed(() => {
  if (!props.currentUserId) return false
  return (
    props.match.result?.reportedBy === props.currentUserId ||
    props.match.createdBy === props.currentUserId
  )
})

const isExpired = computed(() => {
  if (!props.match.confirmationDeadline) return false
  return new Date(props.match.confirmationDeadline) < new Date()
})

const timeRemaining = computed(() => {
  if (!props.match.confirmationDeadline) return ''
  return formatDistanceToNow(new Date(props.match.confirmationDeadline), {
    locale: dateFnsLocaleFor(locale.value),
    addSuffix: true,
  })
})

const validationModeMessage = computed(() => {
  const mode = props.match.tournament?.validationMode
  const hours = props.match.tournament?.validationTimerHours ?? 24
  if (mode === 'auto') return t('matchConfirmation.validationAuto', { hours })
  if (mode === 'strict') return t('matchConfirmation.validationStrict')
  if (mode === 'admin') return t('matchConfirmation.validationAdmin')
  if (mode === 'none')
    return t('matchConfirmation.validationNone', { days: POST_FINALIZATION_DISPUTE_DAYS })
  return ''
})

const validationModeBannerClass = computed(() => {
  const mode = props.match.tournament?.validationMode
  if (mode === 'auto') return 'border-match-win/30 bg-match-win/10 text-match-win'
  if (mode === 'strict')
    return 'border-mode-championship/40 bg-mode-championship-container text-mode-championship'
  if (mode === 'admin') return 'border-primary/40 bg-primary/10 text-primary'
  if (mode === 'none') return 'border-gold/40 bg-gold-container text-gold'
  return ''
})

const validationModeIcon = computed(() => {
  const mode = props.match.tournament?.validationMode
  if (mode === 'auto') return 'fa-bolt'
  if (mode === 'strict') return 'fa-shield-halved'
  if (mode === 'admin') return 'fa-crown'
  if (mode === 'none') return 'fa-eye-slash'
  return 'fa-circle-info'
})

function formatDate(date?: Date | string) {
  if (!date) return ''
  const d = typeof date === 'string' ? new Date(date) : date
  return d.toLocaleDateString(locale.value, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function openResponseDialog(intent: 'agree' | 'dispute') {
  responseIntent.value = intent
  disputeReason.value = ''
  responseDialogVisible.value = true
}

function acceptResult() {
  responseIntent.value = 'agree'
  emit('respond', { type: 'agree', reason: undefined })
}

function submitResponse() {
  emit('respond', {
    type: responseIntent.value,
    reason: disputeReason.value || undefined,
  })
  responseDialogVisible.value = false
}
</script>
