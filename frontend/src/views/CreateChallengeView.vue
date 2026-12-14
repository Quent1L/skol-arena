<template>
  <div class="flex flex-col min-h-dvh bg-background">
    <PageTitleBar
      class="sticky top-(--app-header-h) z-10"
      inner-class="max-w-2xl mx-auto"
      :title="t('createChallengeView.newTitle')"
    >
      <template v-if="!isMobile" #leading>
        <UButton
          variant="ghost"
          icon="i-fa7-solid:arrow-left"
          size="lg"
          class="rounded-full"
          :aria-label="t('createChallengeView.previous')"
          @click="router.back()"
        />
      </template>
    </PageTitleBar>

    <!-- Same step dots as the match form -->
    <div class="w-full max-w-2xl mx-auto px-4 pt-3 flex items-center" data-test="challenge-steps">
      <template v-for="(s, idx) in steps" :key="s.value">
        <span
          :class="[
            'rounded-full border-2 size-9 inline-flex items-center justify-center flex-none transition-colors',
            step === s.value
              ? 'bg-primary text-on-primary-container'
              : idx < stepIndex
                ? 'bg-primary/10 text-primary'
                : 'border-outline-variant text-muted',
          ]"
          :title="s.label"
        >
          <UIcon :name="s.icon" class="size-4" />
        </span>
        <div
          v-if="idx < steps.length - 1"
          :class="[
            'flex-1 h-0.5 transition-colors',
            idx < stepIndex ? 'bg-primary' : 'bg-surface-container-highest',
          ]"
        />
      </template>
    </div>

    <div class="flex-1 w-full max-w-2xl mx-auto px-4 pb-[calc(6rem+env(safe-area-inset-bottom))]">
      <USkeleton v-if="loading" class="mt-6 h-40 w-full" />
      <UAlert
        v-else-if="loadFailed"
        class="mt-6"
        color="error"
        variant="subtle"
        :title="t('createChallengeView.loadError')"
      />
      <template v-else-if="me">
        <div v-show="step === 'players'">
          <ParticipantsStep
            v-model:all-player-ids="allPlayerIds"
            :tournament-id="tournamentId"
            :players="pickerPlayers"
            :locked-ids="forOthers ? undefined : [me]"
            :disabled-reasons="disabledReasons"
            :min-team-size="1"
            :max-team-size="allowDoubles ? 2 : 1"
            hide-navigation
          />
          <p class="mt-4 text-sm text-muted">{{ playersHint }}</p>
          <UAlert
            v-if="uneven"
            class="mt-4"
            color="warning"
            variant="subtle"
            :title="t(`createChallengeView.${forOthers ? 'othersUnevenSides' : 'unevenSides'}`)"
            data-test="challenge-uneven"
          />
          <UAlert
            v-else-if="noChallenger"
            class="mt-4"
            color="warning"
            variant="subtle"
            :title="t('createChallengeView.noChallenger')"
            data-test="challenge-no-challenger"
          />
        </div>

        <UFormField
          v-if="step === 'challenger'"
          class="pt-4"
          :label="t('createChallengeView.challenger')"
          :help="t('createChallengeView.challengerHelp')"
        >
          <URadioGroup
            v-model="pickedChallengerId"
            :items="challengerItems"
            variant="card"
            size="xl"
            data-test="challenge-challenger"
          >
            <template #label="{ item }">
              <span class="flex items-center gap-2">
                <PlayerAvatar :name="item.label" :player-id="item.value" size="sm" />
                {{ item.label }}
              </span>
            </template>
          </URadioGroup>
        </UFormField>

        <CompositionStep
          v-if="step === 'composition'"
          v-model:sides="sides"
          v-model:all-player-ids="allPlayerIds"
          :tournament-id="tournamentId"
          :player-names="playerNames"
          :min-team-size="2"
          :max-team-size="2"
          hide-navigation
        />

        <ChallengeTermsStep
          v-if="step === 'terms'"
          v-model:format="format"
          v-model:stake="stake"
          v-model:message="message"
          v-model:sendable="sendable"
          :tournament-id="tournamentId"
          :opponent-ids="opponentIds"
          :partner-id="partnerId"
          :challenger-id="forOthers ? challengerId : undefined"
          :challenger-name="forOthers && challengerId ? playerNames[challengerId] : undefined"
        />
      </template>
    </div>

    <!-- Fixed action bar, like the match form -->
    <div
      class="fixed bottom-0 inset-x-0 z-10 border-t bg-surface-container-low border-outline-variant px-4 pt-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <div class="max-w-2xl mx-auto flex gap-3">
        <UButton
          v-if="stepIndex > 0"
          color="neutral"
          variant="ghost"
          size="lg"
          icon="i-fa7-solid:arrow-left"
          :label="t('createChallengeView.previous')"
          @click="step = steps[stepIndex - 1].value"
        />
        <UButton
          v-if="step !== 'terms'"
          class="flex-1 justify-center"
          size="lg"
          trailing-icon="i-fa7-solid:arrow-right"
          :label="t('createChallengeView.next')"
          :disabled="!canAdvance"
          data-test="challenge-next"
          @click="step = steps[stepIndex + 1].value"
        />
        <UButton
          v-else
          class="flex-1 justify-center"
          size="lg"
          icon="i-fa7-solid:khanda"
          :label="t('createChallengeView.send')"
          :disabled="!sendable"
          :loading="sending"
          data-test="challenge-send"
          @click="send"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { ChallengeFormat, MatchSideInput } from '@skol-arena/shared/types/index'
import PageTitleBar from '@/components/ui/PageTitleBar.vue'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import ParticipantsStep from '@/components/match/steps/ParticipantsStep.vue'
import CompositionStep from '@/components/match/steps/CompositionStep.vue'
import ChallengeTermsStep from '@/components/challenge/ChallengeTermsStep.vue'
import { challengeApi } from '@/composables/challenge/challenge.api'
import {
  useChallengeActions,
  useChallengeAvailability,
} from '@/composables/challenge/challenge.service'
import { participantApi } from '@/composables/participant.api'
import { tournamentApi } from '@/composables/tournament/tournament.api'
import { useAuth } from '@/composables/useAuth'
import { useViewport } from '@/composables/useViewport'

type Step = 'players' | 'challenger' | 'composition' | 'terms'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const { isMobile } = useViewport()
const { appUser } = useAuth()
const { run } = useChallengeActions()

const tournamentId = route.params.id as string
const presetOpponent = typeof route.query.opponentId === 'string' ? route.query.opponentId : null
const me = computed(() => appUser.value?.id)
/** An admin sets the challenge up between other players: one of them is the challenger. */
const forOthers = route.query.forOthers === '1'
const pickedChallengerId = ref<string>()

const loading = ref(true)
const loadFailed = ref(false)
const players = ref<{ id: string; displayName: string }[]>([])
const allowDoubles = ref(false)
const allPlayerIds = ref<string[]>([])
const sides = ref<MatchSideInput[]>([])
const step = ref<Step>('players')
const format = ref<ChallengeFormat>('bo3')
const stake = ref(0)
const message = ref('')
const sendable = ref(false)
const sending = ref(false)

const { blockersById, challengerBlockersById } = useChallengeAvailability(ref(tournamentId))
const disabledReasons = computed(() =>
  Object.fromEntries(
    Object.entries(blockersById.value)
      .filter(([id]) => forOthers || id !== me.value)
      .map(([id, blockers]) => [id, t(`challengeBlocker.${blockers[0]}`)]),
  ),
)
const playerNames = computed(() =>
  Object.fromEntries(players.value.map((p) => [p.id, p.displayName])),
)
/** Why this player cannot be the challenger. They can still be an opponent or a partner. */
function challengerReason(id: string): string | undefined {
  const blocker = challengerBlockersById.value[id]?.[0]
  return blocker && t(`challengeBlocker.${blocker}`)
}
const pickerPlayers = computed(() =>
  forOthers
    ? players.value.map((p) => ({ ...p, subtitle: challengerReason(p.id) }))
    : players.value,
)
const possibleChallengers = computed(() =>
  allPlayerIds.value.filter((id) => !challengerBlockersById.value[id]),
)
const noChallenger = computed(
  () => forOthers && allPlayerIds.value.length > 1 && possibleChallengers.value.length === 0,
)
const challengerItems = computed(() =>
  allPlayerIds.value.map((id) => ({
    value: id,
    label: playerNames.value[id] ?? id,
    description: challengerReason(id),
    disabled: !!challengerBlockersById.value[id],
  })),
)
/** Me, or for an admin the only player who can send a challenge, else the one they picked. */
const challengerId = computed(() => {
  if (!forOthers) return me.value
  if (possibleChallengers.value.length === 1) return possibleChallengers.value[0]
  return possibleChallengers.value.find((id) => id === pickedChallengerId.value)
})
const playersHint = computed(() => {
  const key = forOthers ? 'othersHint' : 'playersHint'
  return t(`createChallengeView.${key}${allowDoubles.value ? '' : '1v1'}`)
})

const isDoubles = computed(() => allPlayerIds.value.length === 4)
const uneven = computed(
  () => allPlayerIds.value.length > 1 && ![2, 4].includes(allPlayerIds.value.length),
)

const steps = computed(() => [
  {
    value: 'players' as const,
    icon: 'i-fa7-solid:users',
    label: t('createChallengeView.stepPlayers'),
  },
  ...(forOthers && possibleChallengers.value.length > 1
    ? [
        {
          value: 'challenger' as const,
          icon: 'i-fa7-solid:user-check',
          label: t('createChallengeView.challenger'),
        },
      ]
    : []),
  ...(isDoubles.value
    ? [
        {
          value: 'composition' as const,
          icon: 'i-fa7-solid:shuffle',
          label: t('createChallengeView.stepComposition'),
        },
      ]
    : []),
  {
    value: 'terms' as const,
    icon: 'i-fa7-solid:khanda',
    label: t('createChallengeView.stepTerms'),
  },
])
const stepIndex = computed(() => steps.value.findIndex((s) => s.value === step.value))

/** The challenger's side is whichever holds them: the composition step may have moved anyone else. */
const challengerSide = computed(() => {
  const id = challengerId.value
  if (!id) return []
  if (!isDoubles.value) return [id]
  return sides.value.find((s) => s.playerIds?.includes(id))?.playerIds ?? [id]
})
const opponentIds = computed(() =>
  allPlayerIds.value.filter((id) => !challengerSide.value.includes(id)),
)
const partnerId = computed(() => challengerSide.value.find((id) => id !== challengerId.value))

const canAdvance = computed(() => {
  if (step.value === 'players')
    return (
      [2, 4].includes(allPlayerIds.value.length) &&
      (allowDoubles.value || !isDoubles.value) &&
      !noChallenger.value
    )
  if (step.value === 'challenger') return !!challengerId.value
  return sides.value.length === 2 && sides.value.every((s) => s.playerIds?.length === 2)
})

// A new roster is split again from scratch.
watch(allPlayerIds, () => (sides.value = []))

// Availability is live: a challenger who can no longer send one must not leave the admin as
// the sender. Sending the challenge also spends it, hence the exception.
watch([stepIndex, challengerId, sending], () => {
  if (sending.value) return
  const needsChallenger = step.value === 'composition' || step.value === 'terms'
  if (stepIndex.value < 0 || (needsChallenger && !challengerId.value)) step.value = 'players'
})

async function load() {
  try {
    const [tournament, participants] = await Promise.all([
      tournamentApi.getById(tournamentId),
      participantApi.getTournamentParticipants(tournamentId),
    ])
    allowDoubles.value = (tournament.maxTeamSize ?? 1) >= 2
    players.value = participants.map((p) => ({ id: p.userId, displayName: p.user.displayName }))
    if (!forOthers) allPlayerIds.value = [me.value!, ...(presetOpponent ? [presetOpponent] : [])]
  } catch {
    loadFailed.value = true
  } finally {
    loading.value = false
  }
}

async function send() {
  sending.value = true
  const created = await run(
    () =>
      challengeApi.create(tournamentId, {
        challengerId: forOthers ? challengerId.value : undefined,
        opponentIds: opponentIds.value,
        partnerId: partnerId.value ?? null,
        format: format.value,
        stake: stake.value,
        message: message.value.trim() || null,
      }),
    'challengeActions.done.create',
  )
  sending.value = false
  if (created) {
    await router.replace({
      name: 'challenge-detail',
      params: { id: tournamentId, challengeId: created.id },
    })
  }
}

onMounted(load)
</script>
