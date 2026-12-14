<template>
  <div
    class="mx-auto flex w-full max-w-4xl flex-col gap-4 px-3 py-4 sm:px-6 sm:py-6"
    data-test="challenge-detail"
  >
    <div v-if="loading && !challenge" class="space-y-4">
      <USkeleton class="h-[2.5rem] w-full rounded-xl!" />
      <USkeleton class="h-[12rem] w-full rounded-2xl!" />
    </div>

    <template v-else-if="challenge">
      <!-- Top bar: same shape as the match detail page. -->
      <div
        class="sticky top-(--app-header-h) z-20 -mx-3 flex items-center gap-2 border-b border-outline-variant bg-background px-3 py-2 sm:-mx-6 sm:px-6"
      >
        <!-- On mobile the header's back button does this job. -->
        <UButton
          v-if="!isMobile"
          color="neutral"
          variant="ghost"
          icon="i-fa7-solid:arrow-left"
          size="lg"
          class="rounded-full"
          :aria-label="t('challengeDetailView.back')"
          :to="{
            path: `/tournaments/${tournamentId}/matches`,
            query: { matchesSub: 'challenges' },
          }"
        />
        <div class="font-label min-w-0 flex-1 truncate text-sm font-semibold text-white/80">
          <i class="fa-solid fa-khanda text-tertiary" aria-hidden="true" />
          {{
            t('challengeCard.header', {
              format: formatLabel(challenge.format),
              stake: challenge.stake,
            })
          }}
        </div>
        <div class="flex shrink-0 items-center gap-1.5">
          <span class="flex h-1.5 w-1.5 rounded-full" :class="statusDotClass(challenge.status)" />
          <span class="font-label text-xs text-muted" data-test="challenge-status">
            {{ t(`challengeStatus.${challenge.status}`) }}
          </span>
        </div>
      </div>

      <!-- Hero: the two sides and the series score. -->
      <SurfacePanel :padded="false">
        <div class="flex items-center gap-2 px-2 pb-4 pt-8 sm:gap-6 sm:px-5 sm:pb-6">
          <ChallengeSideColumn :challenge="challenge" side="A" />
          <div
            v-if="challenge.status !== 'pending'"
            class="flex shrink-0 items-center gap-2 sm:gap-4"
            data-test="challenge-score"
          >
            <ChallengePips v-bind="pips(challenge.winsA)" />
            <span
              class="h-8 w-px shrink-0 bg-surface-container-highest sm:h-12"
              aria-hidden="true"
            />
            <ChallengePips v-bind="pips(challenge.winsB)" />
          </div>
          <div v-else class="font-headline shrink-0 text-2xl font-medium text-muted sm:text-3xl">
            {{ t('matchCard.vs') }}
          </div>
          <ChallengeSideColumn :challenge="challenge" side="B" />
        </div>
      </SurfacePanel>

      <!-- First thing under the score: playing the series is what this page is for. -->
      <UButton
        v-if="canRecordMatch"
        size="xl"
        block
        icon="i-fa7-solid:plus"
        :label="t('challengeDetailView.recordMatch')"
        :to="{
          name: 'create-match',
          params: { tournamentId },
          query: { challengeId: challenge.id },
        }"
        data-test="challenge-record-match"
      />

      <!-- Meta strip -->
      <SurfacePanel>
        <div class="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
          <div v-for="item in metaItems" :key="item.label" class="min-w-0">
            <div class="font-label text-xs text-muted">{{ item.label }}</div>
            <div
              class="mt-1 text-sm font-medium tabular-nums text-highlighted"
              :data-test="item.test"
            >
              {{ item.value }}
            </div>
          </div>
        </div>
        <p v-if="challenge.message" class="mt-4 text-sm text-toned">« {{ challenge.message }} »</p>
        <p class="mt-4 text-xs text-muted">
          {{ t('challengeDetailView.matchesCountNormally', { n: challenge.shieldMinGain }) }}
        </p>
      </SurfacePanel>

      <SurfacePanel>
        <template #header>
          <SectionHeader icon="fa fa-users" :title="t('challengeDetailView.participants')" />
        </template>
        <ul class="flex flex-col gap-2">
          <li
            v-for="p in challenge.participants"
            :key="p.id"
            class="flex items-center justify-between gap-2 text-sm"
            :data-test="`participant-${p.id}`"
          >
            <span class="min-w-0 truncate">
              <RouterLink
                :to="{ path: `/players/${p.id}`, query: { tournamentId } }"
                class="transition-colors hover:text-primary"
              >
                {{ p.displayName }}
              </RouterLink>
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
      </SurfacePanel>

      <section v-if="matchCards.length > 0" data-test="challenge-matches">
        <SectionHeader
          class="mb-2"
          icon="fa fa-list-ol"
          :title="t('challengeDetailView.series')"
          :count="matchCards.length"
        />
        <!-- The same cards as the match list; only the series' own verdict is added. -->
        <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
          <div v-for="m in matchCards" :key="m.id" class="flex flex-col gap-1">
            <MatchCard :entry="m" />
            <span
              v-if="notCounted.has(m.id)"
              class="px-1 text-xs text-muted"
              data-test="challenge-match-not-counted"
            >
              {{ t('challengeDetailView.matchNotCounted') }}
            </span>
          </div>
        </div>
      </section>

      <div class="flex flex-col gap-2 sm:flex-row">
        <template v-if="awaitsMe">
          <UButton
            size="lg"
            block
            color="neutral"
            variant="outline"
            :loading="busy"
            :label="t('challengeActions.decline')"
            @click="run('decline')"
          />
          <UButton
            size="lg"
            block
            :loading="busy"
            :label="t('challengeActions.accept')"
            @click="run('accept')"
          />
        </template>
        <SlideConfirm
          v-if="canWithdraw"
          :label="t('challengeDetailView.slideToWithdraw')"
          color="error"
          :disabled="busy"
          :on-confirm="withdraw"
          class="sm:flex-1"
        />
        <UButton
          v-if="canAdminCancel"
          size="lg"
          block
          color="error"
          variant="soft"
          :loading="busy"
          :label="t('challengeActions.cancel')"
          @click="confirmCancel"
        />
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { RouterLink, useRoute } from 'vue-router'
import { useDocumentVisibility } from '@vueuse/core'
import { useI18n } from 'vue-i18n'
import {
  WINS_TO_DECIDE,
  type ChallengeDetail,
  type ChallengeParticipant,
  type ClientMatchCard,
} from '@skol-arena/shared/types/index'
import { challengeApi } from '@/composables/challenge/challenge.api'
import { matchApi } from '@/composables/match/match.api'
import MatchCard from '@/components/match/MatchCard.vue'
import { onChallengesUpdated, useChallengeActions } from '@/composables/challenge/challenge.service'
import { useNotificationService } from '@/composables/notification/notification.service'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import { useAuth } from '@/composables/useAuth'
import { useViewport } from '@/composables/useViewport'
import {
  awaitsAnswerFrom,
  formatLabel,
  statusDotClass,
  viewerSide,
} from '@/utils/challenge-display'
import ChallengePips from '@/components/challenge/ChallengePips.vue'
import ChallengeSideColumn from '@/components/challenge/ChallengeSideColumn.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import SurfacePanel from '@/components/ui/SurfacePanel.vue'
import SlideConfirm from '@/components/ui/SlideConfirm.vue'

const route = useRoute()
const { t, locale } = useI18n()
const { appUser } = useAuth()
const confirm = useConfirmDialog()
const { busy, act, acceptOnBehalf } = useChallengeActions()
const { isMobile } = useViewport()

const tournamentId = computed(() => route.params.id as string)
const challenge = ref<ChallengeDetail | null>(null)
const matchCards = ref<ClientMatchCard[]>([])
const loading = ref(true)

async function load() {
  const challengeId = route.params.challengeId as string
  try {
    const [detail, cards] = await Promise.all([
      challengeApi.get(challengeId),
      // A Bo5 plus its cancelled or late matches: far below one page.
      matchApi.list({ challengeId, limit: 50 }),
    ])
    challenge.value = detail
    matchCards.value = cards.data
  } finally {
    loading.value = false
  }
}

function pips(wins: number) {
  const total = WINS_TO_DECIDE[challenge.value!.format]
  return { wins, total, large: true, 'aria-label': t('challengeCard.wins', { n: wins, total }) }
}

const me = computed(() => appUser.value?.id)
const awaitsMe = computed(() => !!challenge.value && awaitsAnswerFrom(challenge.value, me.value))
const canWithdraw = computed(
  () =>
    challenge.value?.status === 'pending' &&
    challenge.value.challengerId === me.value &&
    !awaitsMe.value,
)
const canAdminCancel = computed(
  () =>
    !!challenge.value?.canManage &&
    ['pending', 'active'].includes(challenge.value.status) &&
    !canWithdraw.value &&
    challenge.value.matches.every((m) => m.status === 'cancelled'),
)

/** An open series a participant (or an organiser) can still add a match to. */
const canRecordMatch = computed(() => {
  const c = challenge.value
  if (c?.status !== 'active') return false
  if (c.deadline && new Date(c.deadline).getTime() <= Date.now()) return false
  return c.canManage || c.participants.some((p) => p.id === me.value)
})

const metaItems = computed(() => {
  const c = challenge.value!
  const items = [
    {
      label: t('challengeDetailView.odds'),
      value: oddsLabel.value,
      test: 'challenge-odds',
    },
  ]
  if (dueDate.value)
    items.push({ label: dueLabel.value, value: dueDate.value, test: 'challenge-due' })
  if (c.shieldTotal > 0)
    items.push({
      label: t('challengeDetailView.shieldApplied'),
      value: `+${c.shieldTotal}`,
      test: 'challenge-shield-applied',
    })
  return items
})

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
  if (response === 'accepted') return 'text-success'
  return response === 'declined' ? 'text-error' : 'text-warning'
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

/** Finalized matches outside the window or past the decider: the series ignored them. */
const notCounted = computed(
  () =>
    new Set(
      (challenge.value?.matches ?? [])
        .filter((m) => m.status === 'finalized' && !countsForSeries(m))
        .map((m) => m.id),
    ),
)

async function run(action: 'accept' | 'decline' | 'withdraw' | 'cancel') {
  const updated = await act(challenge.value!, action)
  if (updated) challenge.value = updated
}

// The slide is the challenger's confirmation; an organizer's cancel keeps the dialog.
async function withdraw() {
  const updated = await act(challenge.value!, 'withdraw')
  // act() already toasted the failure: the throw only makes the slide shake back.
  if (!updated) throw new Error('challenge not withdrawn')
  challenge.value = updated
}

async function confirmCancel() {
  const ok = await confirm({
    title: t('challengeDetailView.confirm.cancel.title'),
    message: t('challengeDetailView.confirm.cancel.message'),
    color: 'error',
  })
  if (ok) await run('cancel')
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

// On screen, this page says all the challenge's notifications do, those that arrive live
// included. In a background tab nothing was seen yet: they wait for the return.
const { markChallengeRead } = useNotificationService()
const visibility = useDocumentVisibility()
watch([challenge, visibility], () => {
  if (challenge.value && visibility.value === 'visible') void markChallengeRead(challenge.value.id)
})

onMounted(load)
onChallengesUpdated(() => tournamentId.value, load)
</script>
