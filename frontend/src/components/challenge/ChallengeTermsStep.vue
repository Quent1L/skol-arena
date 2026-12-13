<template>
  <div class="flex flex-col gap-6 pt-4" data-test="challenge-terms">
    <UFormField :label="t('createChallengeView.format')">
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

    <UFormField :label="t('createChallengeView.stake')">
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
      {{
        challengerName
          ? t('createChallengeView.ifPlayerWins', { name: challengerName })
          : t('createChallengeView.ifYouWin')
      }}
      <span class="font-medium tabular-nums text-match-win">+{{ selected.stakeA }}</span>
      ·
      {{
        challengerName ? t('createChallengeView.ifPlayerLoses') : t('createChallengeView.ifYouLose')
      }}
      <span class="font-medium tabular-nums text-match-loss">−{{ selected.stakeB }}</span>
      <span class="block text-xs text-muted">{{ t('createChallengeView.plusMatches') }}</span>
    </p>

    <UFormField :label="t('createChallengeView.message')" :hint="`${message.length}/${MAX}`">
      <UTextarea v-model="message" :maxlength="MAX" :rows="2" class="w-full" />
    </UFormField>

    <UAlert
      v-for="b in blockers"
      :key="b.blocker"
      color="warning"
      variant="subtle"
      :title="t(`challengeBlocker.${b.blocker}`)"
      data-test="challenge-blocker"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import {
  CHALLENGE_MESSAGE_MAX,
  type ChallengeEligibility,
  type ChallengeFormat,
} from '@skol-arena/shared/types/index'
import { challengeApi } from '@/composables/challenge/challenge.api'
import { formatLabel } from '@/utils/challenge-display'

const MAX = CHALLENGE_MESSAGE_MAX

/** Format, stake and message of a challenge between sides already picked, priced live. */
const props = defineProps<{
  tournamentId: string
  opponentIds: string[]
  partnerId?: string
  /** Set when an admin sends the challenge for someone else. */
  challengerId?: string
  challengerName?: string
}>()

const format = defineModel<ChallengeFormat>('format', { required: true })
const stake = defineModel<number>('stake', { required: true })
const message = defineModel<string>('message', { required: true })
/** True once the terms are priced and nothing blocks the challenge. */
const sendable = defineModel<boolean>('sendable', { default: false })

const { t } = useI18n()
const eligibility = ref<ChallengeEligibility | null>(null)

const formats = computed(() => [...new Set(eligibility.value?.terms.map((x) => x.format) ?? [])])
const stakes = computed(() => [...new Set(eligibility.value?.terms.map((x) => x.stake) ?? [])])
const selected = computed(() =>
  eligibility.value?.terms.find((x) => x.format === format.value && x.stake === stake.value),
)
const blockers = computed(() => eligibility.value?.blockers ?? [])

watch(
  [selected, blockers],
  () => (sendable.value = !!selected.value && blockers.value.length === 0),
  { immediate: true },
)

async function refreshEligibility() {
  if (props.opponentIds.length === 0) return
  eligibility.value = await challengeApi.eligibility(
    props.tournamentId,
    props.opponentIds,
    props.partnerId,
    props.challengerId,
  )
  if (!formats.value.includes(format.value))
    format.value = formats.value.includes('bo3') ? 'bo3' : formats.value[0]
  if (!stakes.value.includes(stake.value)) stake.value = eligibility.value.defaultStake
}

watch(
  () => [props.opponentIds.join(','), props.partnerId, props.challengerId],
  refreshEligibility,
  { immediate: true },
)
</script>
