<template>
  <UModal
    v-model:open="open"
    :title="
      opponentName
        ? t('createChallengeModal.title', { name: opponentName })
        : t('createChallengeModal.newTitle')
    "
  >
    <template #body>
      <div class="flex flex-col gap-4" data-test="create-challenge">
        <UFormField v-if="!props.opponentId" :label="t('createChallengeModal.opponent')">
          <USelectMenu
            v-model="pickedOpponentId"
            :items="opponentItems"
            value-key="value"
            class="w-full"
            data-test="challenge-opponent"
          />
        </UFormField>

        <UTabs v-if="allowDoubles" v-model="mode" :items="modeItems" :content="false" size="sm" />

        <div v-if="mode === '2v2'" class="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <UFormField :label="t('createChallengeModal.partner')">
            <USelectMenu
              v-model="partnerId"
              :items="playerItems"
              value-key="value"
              class="w-full"
            />
          </UFormField>
          <UFormField :label="t('createChallengeModal.secondOpponent')">
            <USelectMenu
              v-model="secondOpponentId"
              :items="playerItems"
              value-key="value"
              class="w-full"
            />
          </UFormField>
        </div>

        <UFormField :label="t('createChallengeModal.format')">
          <div class="flex gap-2">
            <UButton
              v-for="f in formats"
              :key="f"
              :variant="format === f ? 'solid' : 'outline'"
              :label="formatLabel(f)"
              @click="format = f"
            />
          </div>
        </UFormField>

        <UFormField :label="t('createChallengeModal.stake')">
          <div class="flex gap-2">
            <UButton
              v-for="s in stakes"
              :key="s"
              :variant="stake === s ? 'solid' : 'outline'"
              :label="String(s)"
              @click="stake = s"
            />
          </div>
        </UFormField>

        <p v-if="selected" class="text-sm" data-test="challenge-preview">
          {{ t('createChallengeModal.ifYouWin') }}
          <span class="font-medium tabular-nums text-match-win">+{{ selected.stakeA }}</span>
          · {{ t('createChallengeModal.ifYouLose') }}
          <span class="font-medium tabular-nums text-match-loss">−{{ selected.stakeB }}</span>
          <span class="block text-xs text-muted">{{ t('createChallengeModal.plusMatches') }}</span>
        </p>

        <UFormField :label="t('createChallengeModal.message')" :hint="`${message.length}/${MAX}`">
          <UTextarea v-model="message" :maxlength="MAX" :rows="2" class="w-full" />
        </UFormField>

        <UAlert
          v-for="b in blockers"
          :key="b.blocker"
          color="warning"
          variant="subtle"
          :title="blockerLabel(b)"
          data-test="challenge-blocker"
        />
      </div>
    </template>
    <template #footer>
      <UButton
        block
        icon="i-fa7-solid:khanda"
        :disabled="!canSend"
        :loading="sending"
        :label="t('createChallengeModal.send')"
        @click="send"
      />
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import {
  CHALLENGE_MESSAGE_MAX,
  type ChallengeEligibility,
  type ChallengeFormat,
} from '@skol-arena/shared/types/index'
import { challengeApi } from '@/composables/challenge/challenge.api'
import { useChallengeActions } from '@/composables/challenge/challenge.service'
import { participantApi } from '@/composables/participant.api'
import { formatLabel } from '@/utils/challenge-display'

const MAX = CHALLENGE_MESSAGE_MAX

const props = defineProps<{
  tournamentId: string
  /** Omitted when opened from the challenge list: the opponent is picked in the dialog. */
  opponentId?: string
  opponentName?: string
  /** The season allows sides of two: offer the 2v2 mode. */
  allowDoubles?: boolean
  currentUserId: string
}>()
const open = defineModel<boolean>('open', { default: false })

const { t } = useI18n()
const router = useRouter()
const { run } = useChallengeActions()

const mode = ref<'1v1' | '2v2'>('1v1')
const partnerId = ref<string | undefined>()
const secondOpponentId = ref<string | undefined>()
const format = ref<ChallengeFormat>('bo3')
const stake = ref<number>(0)
const message = ref('')
const eligibility = ref<ChallengeEligibility | null>(null)
const players = ref<{ value: string; label: string }[]>([])
const sending = ref(false)
const pickedOpponentId = ref<string | undefined>()
const opponentId = computed(() => props.opponentId ?? pickedOpponentId.value)
const opponentName = computed(
  () => props.opponentName ?? players.value.find((p) => p.value === pickedOpponentId.value)?.label,
)

const modeItems = computed(() => [
  { label: '1v1', value: '1v1' },
  { label: '2v2', value: '2v2' },
])

const taken = computed(
  () => new Set([props.currentUserId, opponentId.value, partnerId.value, secondOpponentId.value]),
)
const playerItems = computed(() =>
  players.value.filter(
    (p) =>
      !taken.value.has(p.value) ||
      p.value === partnerId.value ||
      p.value === secondOpponentId.value,
  ),
)

const opponentItems = computed(() =>
  players.value.filter(
    (p) =>
      p.value === pickedOpponentId.value ||
      (p.value !== props.currentUserId &&
        p.value !== partnerId.value &&
        p.value !== secondOpponentId.value),
  ),
)

const opponents = computed(() => {
  if (!opponentId.value) return []
  return mode.value === '2v2' && secondOpponentId.value
    ? [opponentId.value, secondOpponentId.value]
    : [opponentId.value]
})
const partner = computed(() => (mode.value === '2v2' ? partnerId.value : undefined))
const sidesReady = computed(
  () =>
    !!opponentId.value && (mode.value === '1v1' || (!!partnerId.value && !!secondOpponentId.value)),
)

const formats = computed(() => [...new Set(eligibility.value?.terms.map((x) => x.format) ?? [])])
const stakes = computed(() => [...new Set(eligibility.value?.terms.map((x) => x.stake) ?? [])])
const selected = computed(() =>
  eligibility.value?.terms.find((x) => x.format === format.value && x.stake === stake.value),
)
const blockers = computed(() => eligibility.value?.blockers ?? [])
const canSend = computed(() => sidesReady.value && !!selected.value && blockers.value.length === 0)

async function refreshEligibility() {
  if (!open.value || !sidesReady.value) return
  eligibility.value = await challengeApi.eligibility(
    props.tournamentId,
    opponents.value,
    partner.value,
  )
  if (!formats.value.includes(format.value))
    format.value = formats.value.includes('bo3') ? 'bo3' : formats.value[0]
  if (!stakes.value.includes(stake.value)) stake.value = eligibility.value.defaultStake
}

async function loadPlayers() {
  if (players.value.length > 0) return
  const list = await participantApi.getTournamentParticipants(props.tournamentId)
  players.value = list.map((p) => ({ value: p.userId, label: p.user.displayName }))
}

function blockerLabel(b: ChallengeEligibility['blockers'][number]): string {
  return t(`challengeBlocker.${b.blocker}`)
}

async function send() {
  sending.value = true
  const created = await run(
    () =>
      challengeApi.create(props.tournamentId, {
        opponentIds: opponents.value,
        partnerId: partner.value ?? null,
        format: format.value,
        stake: stake.value,
        message: message.value.trim() || null,
      }),
    'challengeActions.done.create',
  )
  sending.value = false
  if (!created) return
  open.value = false
  router.push({
    name: 'challenge-detail',
    params: { id: props.tournamentId, challengeId: created.id },
  })
}

watch([open, opponents, partner], refreshEligibility, { immediate: true })
watch(mode, (m) => m === '2v2' && loadPlayers())
watch(open, (o) => o && !props.opponentId && loadPlayers(), { immediate: true })
</script>
