<template>
  <div class="max-w-2xl mx-auto p-4 sm:p-6">
    <h1 class="text-2xl font-semibold mb-6">
      {{
        props.resultOnly
          ? t('matchFormStepperDesktop.correctResult')
          : isEditMode
            ? t('matchFormStepperDesktop.completeMatch')
            : t('matchFormStepperDesktop.createMatch')
      }}
    </h1>

    <UCard variant="soft">
      <div class="w-full">
        <!-- Custom step progress indicator -->
        <div class="flex items-center mb-6">
          <template v-for="(step, idx) in visibleSteps" :key="step.value">
            <button
              class="bg-transparent border-0 p-0 flex-none"
              :disabled="idx >= activeStepIndex"
              @click="idx < activeStepIndex && (activeStep = step.value)"
            >
              <span
                :class="[
                  'rounded-full border-2 w-10 h-10 inline-flex items-center justify-center transition-colors',
                  activeStep === step.value
                    ? 'bg-primary text-on-primary-container'
                    : idx < activeStepIndex
                      ? 'bg-primary/10 text-primary cursor-pointer'
                      : 'border-outline-variant text-muted',
                ]"
              >
                <i :class="step.icon" />
              </span>
            </button>
            <div
              v-if="idx < visibleSteps.length - 1"
              :class="[
                'flex-1 h-0.5 transition-colors',
                idx < activeStepIndex ? 'bg-primary' : 'bg-surface-container-highest',
              ]"
            />
          </template>
        </div>
        <p class="-mt-3 mb-4 text-sm text-muted" aria-live="polite">
          {{
            t('matchFormStepperMobile.stepProgress', {
              current: activeStepIndex + 1,
              total: visibleSteps.length,
            })
          }}
        </p>

        <!-- Step 1: Quand -->
        <div v-if="activeStep === 'when'">
          <WhenStep
            v-model:played-at="formState.playedAt"
            :min-date="tournamentMinDate"
            :max-date="tournamentMaxDate"
            :missed-challenge="missedChallenge"
            :next-label="
              isFutureDate && isLastStepBeforeResult
                ? t('matchFormStepperMobile.scheduleMatch')
                : undefined
            "
            :loading="matchLoading"
            @next="goToStep('when', nextStepAfterWhen)"
          />
        </div>

        <!-- Step 2a: Participants (flex) -->
        <div v-if="isFlexMode && activeStep === 'participants'">
          <ParticipantsStep
            v-model:all-player-ids="formState.allPlayerIds"
            :tournament-id="props.tournamentId"
            :played-at="formState.playedAt"
            :match-id="props.matchId"
            :players="participants"
            :min-team-size="tournament?.minTeamSize"
            :max-team-size="tournament?.maxTeamSize"
            :max-sides="tournament?.maxSidesPerMatch ?? 2"
            :next-label="
              isFutureDate && isLastStepBeforeResult
                ? t('matchFormStepperMobile.scheduleMatch')
                : undefined
            "
            @previous="activeStep = 'when'"
            @next="goToStepFromParticipants"
          />
        </div>

        <!-- Step 2b: Teams (static) -->
        <div v-if="isStaticMode && activeStep === 'teams'">
          <h3 class="text-base font-semibold mb-4">
            {{ t('matchFormStepperDesktop.teamsStep') }}
          </h3>
          <TeamsStep
            v-model:sides="formState.sides"
            :tournament-id="props.tournamentId"
            :teams="teams"
            :max-sides="tournament?.maxSidesPerMatch ?? 2"
            :played-at="formState.playedAt"
            :match-id="props.matchId"
            :next-label="isFutureDate ? t('matchFormStepperMobile.scheduleMatch') : undefined"
            @previous="activeStep = 'when'"
            @next="goToStepAfterTeams"
          />
        </div>

        <!-- Step 3: Composition (flex, >2 players) -->
        <div v-if="isFlexMode && needsComposition && activeStep === 'composition'">
          <CompositionStep
            v-model:sides="formState.sides"
            v-model:all-player-ids="formState.allPlayerIds"
            :tournament-id="props.tournamentId"
            :player-names="playersMap"
            :played-at="formState.playedAt"
            :match-id="props.matchId"
            :next-label="isFutureDate ? t('matchFormStepperMobile.scheduleMatch') : undefined"
            :standings="standings"
            :allow-draw="tournament?.allowDraw ?? false"
            :is-ranked="tournament?.mode === 'ranked'"
            :max-sides="tournament?.maxSidesPerMatch ?? 2"
            :min-team-size="tournament?.minTeamSize"
            :max-team-size="tournament?.maxTeamSize"
            @previous="activeStep = 'participants'"
            @next="goToStepAfterComposition"
          />
        </div>

        <!-- Step 4: Result -->
        <div v-if="activeStep === 'result'">
          <ResultStep
            v-model:sides="formState.sides"
            v-model:winner="formState.winnerPosition"
            v-model:outcome-type-id="formState.outcomeTypeId"
            v-model:outcome-reason-id="formState.outcomeReasonId"
            v-model:score-per-side="formState.scorePerSide"
            v-model:rank-per-side="formState.rankPerSide"
            v-model:linked-challenge-id="formState.challengeId"
            :allow-challenge-link="!isEditMode"
            :played-at="formState.playedAt"
            :tournament-id="props.tournamentId"
            :player-names="playersMap"
            :teams="teams"
            :score-enabled="tournament?.scoreEnabled ?? true"
            :min-score="tournament?.minScore"
            :max-score="tournament?.maxScore"
            :loading="matchLoading"
            :initial-outcome-types="outcomeTypes"
            :initial-outcome-reasons="outcomeReasons"
            :initial-score-instructions="scoreInstructions"
            :allow-draw="tournament?.allowDraw ?? false"
            :standings="standings"
            :is-ranked="tournament?.mode === 'ranked'"
            :submit-label="isEditMode ? t('common.update') : undefined"
            @previous="goBackFromResult"
            @create="submitMatch"
          />
        </div>
      </div>
    </UCard>
  </div>
</template>

<script setup lang="ts">
import { computed, inject } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { MATCH_FORM_KEY } from '@/composables/match/match-form.context'
import { useMatchService } from '@/composables/match/match.service'
import { useMatchDateBounds } from '@/composables/match/useMatchDateBounds'
import { oneSidePerPlayer } from '@/composables/match/team-composition'
import WhenStep from '@/components/match/steps/WhenStep.vue'
import ParticipantsStep from '@/components/match/steps/ParticipantsStep.vue'
import TeamsStep from '@/components/match/steps/TeamsStep.vue'
import CompositionStep from '@/components/match/steps/CompositionStep.vue'
import ResultStep from '@/components/match/steps/ResultStep.vue'
import { buildCreateMatchRequest, buildUpdateMatchRequest } from '@/composables/match/match-payload'

interface Props {
  tournamentId: string
  matchId?: string
  /** Players and sides are set (bracket, challenge): only the date and the result are asked. */
  lineupLocked?: boolean
  /** Correction of a finalized match: only the result step is shown. */
  resultOnly?: boolean
}

const props = defineProps<Props>()

const { t } = useI18n()
const router = useRouter()

const {
  loading: matchLoading,
  createMatchWithNavigation,
  updateMatchWithNavigation,
} = useMatchService()

const isEditMode = computed(() => !!props.matchId)

const ctx = inject(MATCH_FORM_KEY)!
const formState = ctx.formState
const activeStep = ctx.activeStep
const tournament = ctx.tournament
const playersMap = ctx.playersMap
const teams = ctx.teams
const participants = ctx.participants
const outcomeTypes = ctx.outcomeTypes
const outcomeReasons = ctx.outcomeReasons
const scoreInstructions = ctx.scoreInstructions
const standings = ctx.standings
const missedChallenge = ctx.missedChallenge

const isFlexMode = computed(() => tournament.value?.teamMode !== 'static')
const isStaticMode = computed(() => tournament.value?.teamMode === 'static')
const isFutureDate = computed(
  () => !!formState.value.playedAt && formState.value.playedAt > new Date(),
)
// Sides of one player leave nothing to compose: each player is a side.
const needsComposition = computed(
  () => formState.value.allPlayerIds.length > 2 && tournament.value?.maxTeamSize !== 1,
)

const visibleSteps = computed(() => {
  if (props.resultOnly) return [{ value: 'result', icon: 'fas fa-trophy' }]
  const steps: { value: string; icon: string }[] = [{ value: 'when', icon: 'fas fa-calendar-alt' }]
  if (!props.lineupLocked && isFlexMode.value)
    steps.push({ value: 'participants', icon: 'fas fa-users' })
  if (!props.lineupLocked && isStaticMode.value)
    steps.push({ value: 'teams', icon: 'fas fa-layer-group' })
  if (!props.lineupLocked && isFlexMode.value && needsComposition.value)
    steps.push({ value: 'composition', icon: 'fas fa-shuffle' })
  if (!isFutureDate.value) steps.push({ value: 'result', icon: 'fas fa-trophy' })
  return steps
})

const activeStepIndex = computed(() =>
  visibleSteps.value.findIndex((s) => s.value === activeStep.value),
)

const { minDate: tournamentMinDate, maxDate: tournamentMaxDate } = useMatchDateBounds(tournament)

const nextStepAfterWhen = computed(() => {
  if (props.lineupLocked) return 'result'
  if (isStaticMode.value) return 'teams'
  return 'participants'
})

const isLastStepBeforeResult = computed(() => {
  if (props.lineupLocked) return activeStep.value === 'when'
  if (isStaticMode.value) return activeStep.value === 'teams'
  if (needsComposition.value) return activeStep.value === 'composition'
  return activeStep.value === 'participants'
})

function goToStep(_from: string, to: string) {
  if (!formState.value.playedAt) return
  if (props.lineupLocked && isFutureDate.value) void submitMatch()
  else activeStep.value = to
}

function goToStepFromParticipants() {
  if (needsComposition.value) {
    activeStep.value = 'composition'
  } else {
    formState.value.sides = oneSidePerPlayer(formState.value.allPlayerIds)
    if (isFutureDate.value) submitMatch()
    else activeStep.value = 'result'
  }
}

function goToStepAfterTeams() {
  if (isFutureDate.value) submitMatch()
  else activeStep.value = 'result'
}

function goToStepAfterComposition() {
  if (isFutureDate.value) submitMatch()
  else activeStep.value = 'result'
}

function goBackFromResult() {
  if (props.resultOnly) {
    router.back()
  } else if (props.lineupLocked) {
    activeStep.value = 'when'
  } else if (isStaticMode.value) {
    activeStep.value = 'teams'
  } else if (needsComposition.value) {
    activeStep.value = 'composition'
  } else {
    activeStep.value = 'participants'
  }
}

async function submitMatch() {
  const options = {
    tournamentId: props.tournamentId,
    isScheduled: isFutureDate.value,
    scoreEnabled: tournament.value?.scoreEnabled ?? true,
  }

  if (isEditMode.value && props.matchId) {
    await updateMatchWithNavigation(
      props.matchId,
      buildUpdateMatchRequest(formState.value, { ...options, includeLineup: !props.resultOnly }),
      props.tournamentId,
      tournament.value?.mode,
    )
  } else {
    await createMatchWithNavigation(
      buildCreateMatchRequest(formState.value, options),
      props.tournamentId,
      tournament.value?.mode,
    )
  }
}
</script>
