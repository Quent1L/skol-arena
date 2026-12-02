<template>
  <div class="mx-auto flex w-full max-w-2xl flex-col gap-4 p-4" data-test="challenge-detail">
    <UButton
      icon="i-fa7-solid:arrow-left"
      color="neutral"
      variant="ghost"
      class="self-start"
      :label="t('challengeDetailView.back')"
      :to="{ path: `/tournaments/${tournamentId}/matches`, query: { matchesSub: 'challenges' } }"
    />

    <div v-if="loading && !challenge" class="flex justify-center py-12">
      <UIcon name="i-lucide-loader-circle" class="size-10 animate-spin text-muted" />
    </div>

    <template v-else-if="challenge">
      <ChallengeCard :challenge="challenge" class="pointer-events-none" />

      <UCard>
        <dl class="grid grid-cols-1 gap-3 text-sm sm:grid-cols-2">
          <div>
            <dt class="text-muted">{{ t('challengeDetailView.odds') }}</dt>
            <dd class="font-semibold text-highlighted" data-test="challenge-odds">
              {{ oddsLabel }}
            </dd>
          </div>
          <div>
            <dt class="text-muted">{{ t('challengeDetailView.shield') }}</dt>
            <dd class="font-semibold text-highlighted">
              {{ t('challengeDetailView.shieldValue', { n: challenge.shieldMinGain }) }}
            </dd>
          </div>
          <div v-if="dueDate">
            <dt class="text-muted">{{ dueLabel }}</dt>
            <dd class="font-semibold text-highlighted">{{ dueDate }}</dd>
          </div>
          <div v-if="challenge.shieldTotal > 0">
            <dt class="text-muted">{{ t('challengeDetailView.shieldApplied') }}</dt>
            <dd class="font-semibold text-highlighted">+{{ challenge.shieldTotal }}</dd>
          </div>
        </dl>
        <p v-if="challenge.message" class="mt-3 text-sm text-muted italic">
          « {{ challenge.message }} »
        </p>
        <p class="mt-3 text-xs text-muted">{{ t('challengeDetailView.matchesCountNormally') }}</p>
      </UCard>

      <UCard>
        <template #header>
          <h2 class="text-sm font-semibold">{{ t('challengeDetailView.participants') }}</h2>
        </template>
        <ul class="flex flex-col gap-2">
          <li
            v-for="p in challenge.participants"
            :key="p.id"
            class="flex items-center justify-between gap-2 text-sm"
            :data-test="`participant-${p.id}`"
          >
            <span class="min-w-0 truncate">
              {{ p.displayName }}
              <span v-if="p.id === challenge.challengerId" class="text-muted">
                · {{ t('challengeDetailView.challenger') }}
              </span>
            </span>
            <span class="flex shrink-0 items-center gap-2">
              <span class="text-xs" :class="responseClass(p.response)">{{ responseLabel(p) }}</span>
              <UButton
                v-if="canAcceptFor(p)"
                size="xs"
                variant="soft"
                :loading="busy"
                :label="t('challengeDetailView.acceptFor')"
                @click="acceptFor(p)"
              />
            </span>
          </li>
        </ul>
      </UCard>

      <UCard v-if="challenge.matches.length > 0">
        <template #header>
          <h2 class="text-sm font-semibold">{{ t('challengeDetailView.series') }}</h2>
        </template>
        <ul class="flex flex-col gap-2">
          <li v-for="m in challenge.matches" :key="m.id">
            <RouterLink
              :to="`/matches/${m.id}`"
              class="flex justify-between text-sm hover:underline"
            >
              <span :class="m.status === 'cancelled' ? 'text-muted line-through' : ''">
                {{ formatDay(m.playedAt) }}
              </span>
              <span>{{ matchOutcome(m) }}</span>
            </RouterLink>
          </li>
        </ul>
      </UCard>

      <div class="flex flex-col gap-2 sm:flex-row">
        <template v-if="awaitsMe">
          <UButton
            block
            color="neutral"
            variant="outline"
            :loading="busy"
            :label="t('challengeActions.decline')"
            @click="run('decline')"
          />
          <UButton
            block
            :loading="busy"
            :label="t('challengeActions.accept')"
            @click="run('accept')"
          />
        </template>
        <UButton
          v-if="canWithdraw"
          block
          color="neutral"
          variant="outline"
          :loading="busy"
          :label="t('challengeActions.withdraw')"
          @click="confirmThen('withdraw')"
        />
        <UButton
          v-if="canAdminCancel"
          block
          color="error"
          variant="soft"
          :loading="busy"
          :label="t('challengeActions.cancel')"
          @click="confirmThen('cancel')"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import type { ChallengeDetail, ChallengeParticipant } from '@skol-arena/shared/types/index'
import { challengeApi } from '@/composables/challenge/challenge.api'
import { onChallengesUpdated, useChallengeActions } from '@/composables/challenge/challenge.service'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import { useAuth } from '@/composables/useAuth'
import { awaitsAnswerFrom, viewerSide } from '@/utils/challenge-display'
import ChallengeCard from '@/components/challenge/ChallengeCard.vue'

const route = useRoute()
const { t, locale } = useI18n()
const { appUser } = useAuth()
const confirm = useConfirmDialog()
const { busy, act, acceptOnBehalf } = useChallengeActions()

const tournamentId = computed(() => route.params.id as string)
const challenge = ref<ChallengeDetail | null>(null)
const loading = ref(true)

async function load() {
  try {
    challenge.value = await challengeApi.get(route.params.challengeId as string)
  } finally {
    loading.value = false
  }
}

const me = computed(() => appUser.value?.id)
const awaitsMe = computed(() => !!challenge.value && awaitsAnswerFrom(challenge.value, me.value))
const canWithdraw = computed(
  () => challenge.value?.status === 'pending' && challenge.value.challengerId === me.value,
)
const canAdminCancel = computed(
  () =>
    !!challenge.value?.canManage &&
    challenge.value.status === 'active' &&
    challenge.value.matches.every((m) => m.status === 'cancelled'),
)

function canAcceptFor(p: ChallengeParticipant): boolean {
  return (
    !!challenge.value?.canManage &&
    challenge.value.status === 'pending' &&
    p.response === 'pending' &&
    p.id !== me.value
  )
}

/** The odds from the viewer's side; a spectator reads them from the challenger's. */
const oddsLabel = computed(() => {
  const c = challenge.value!
  const side = viewerSide(c, me.value) ?? 'A'
  const p = side === 'A' ? c.winProbabilityA : 1 - c.winProbabilityA
  return `${Math.round(p * 100)} %`
})

const dueLabel = computed(() =>
  challenge.value?.status === 'pending'
    ? t('challengeDetailView.respondBy')
    : t('challengeDetailView.deadline'),
)
const dueDate = computed(() => {
  const c = challenge.value
  if (!c || !['pending', 'active'].includes(c.status)) return null
  return formatDay(c.status === 'pending' ? c.respondBy : c.deadline)
})

function formatDay(date: Date | null | undefined): string {
  if (!date) return ''
  return new Date(date).toLocaleString(locale.value, {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function responseLabel(p: ChallengeParticipant): string {
  if (p.acceptedByAdmin)
    return t('challengeDetailView.acceptedByAdmin', { name: p.acceptedByAdmin.displayName })
  return t(`challengeDetailView.response.${p.response}`)
}

function responseClass(response: ChallengeParticipant['response']): string {
  if (response === 'accepted') return 'text-emerald-400'
  return response === 'declined' ? 'text-red-400' : 'text-amber-400'
}

/** Played inside the window and no later than the decider: what the replay counted. */
function countsForSeries(m: ChallengeDetail['matches'][number]): boolean {
  const c = challenge.value!
  const at = new Date(m.playedAt).getTime()
  const end = c.decidedAt ?? c.deadline
  return (
    !!c.acceptedAt &&
    at >= new Date(c.acceptedAt).getTime() &&
    (!end || at <= new Date(end).getTime())
  )
}

function matchOutcome(m: ChallengeDetail['matches'][number]): string {
  if (m.status === 'cancelled') return t('challengeDetailView.matchCancelled')
  if (m.status !== 'finalized' || !m.winnerSide) return t('challengeDetailView.matchPending')
  if (!countsForSeries(m)) return t('challengeDetailView.matchNotCounted')
  const winners = challenge.value!.participants.filter((p) => p.side === m.winnerSide)
  return t('challengeDetailView.matchWonBy', {
    names: winners.map((p) => p.displayName).join(' / '),
  })
}

async function run(action: 'accept' | 'decline' | 'withdraw' | 'cancel') {
  const updated = await act(challenge.value!, action)
  if (updated) challenge.value = updated
}

async function confirmThen(action: 'withdraw' | 'cancel') {
  const ok = await confirm({
    title: t(`challengeDetailView.confirm.${action}.title`),
    message: t(`challengeDetailView.confirm.${action}.message`),
    color: action === 'cancel' ? 'error' : 'warning',
  })
  if (ok) await run(action)
}

async function acceptFor(p: ChallengeParticipant) {
  const ok = await confirm({
    title: t('challengeDetailView.confirm.acceptFor.title'),
    message: t('challengeDetailView.confirm.acceptFor.message', { name: p.displayName }),
  })
  if (!ok) return
  const updated = await acceptOnBehalf(challenge.value!, p.id)
  if (updated) challenge.value = updated
}

onMounted(load)
onChallengesUpdated(() => tournamentId.value, load)
</script>
