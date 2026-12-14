<template>
  <div class="flex flex-col gap-6" data-test="challenge-list">
    <ULink
      :to="{
        name: 'tournament-tab',
        params: { id: tournamentId, tab: 'settings' },
        hash: '#challenge-rules',
      }"
      class="flex w-fit items-center gap-1.5 text-sm text-muted hover:text-highlighted"
      data-test="challenge-how-it-works"
    >
      <i class="fa fa-circle-question" aria-hidden="true" />
      {{ t('challengeList.howItWorks') }}
    </ULink>

    <!-- Spent quota: said up front, with the day it comes back, in place of a dead button. -->
    <div
      v-if="weeklyResetsAt"
      class="flex items-start gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-4"
      data-test="challenge-quota-used"
    >
      <span
        class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-tertiary-container text-tertiary"
      >
        <i class="fa-solid fa-hourglass-half" aria-hidden="true" />
      </span>
      <div class="flex min-w-0 flex-col gap-1 text-sm">
        <p class="text-base font-semibold text-highlighted">{{ t('challengeList.weeklyUsed') }}</p>
        <p class="text-default">
          {{ t('challengeList.weeklyResetsAt', { date: weeklyResetsAt }) }}
        </p>
        <p class="text-muted">{{ t('challengeList.weeklyStillAccept') }}</p>
        <p class="text-muted" data-test="challenge-quota">{{ activeLabel }}</p>
      </div>
    </div>

    <div
      v-else-if="summary?.quota || canCreate"
      class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p v-if="summary?.quota" class="text-sm text-muted" data-test="challenge-quota">
        {{ t('challengeList.weeklyFree') }} · {{ activeLabel }}
      </p>
      <div v-if="canCreate" class="flex flex-col items-stretch gap-1 sm:items-end">
        <UButton
          icon="i-fa7-solid:khanda"
          size="lg"
          :label="t('challengeList.create')"
          :disabled="!!blockedLabel"
          :to="
            blockedLabel ? undefined : { name: 'create-challenge', params: { id: tournamentId } }
          "
          class="justify-center"
          data-test="challenge-create"
        />
        <span v-if="blockedLabel" class="text-xs text-muted" data-test="challenge-create-blocked">
          {{ blockedLabel }}
        </span>
      </div>
    </div>

    <!-- Outside the quota block: it is the named challenger's quota that counts, not the admin's. -->
    <UButton
      v-if="canManage"
      icon="i-fa7-solid:user-plus"
      color="neutral"
      variant="outline"
      :label="t('challengeList.createForOthers')"
      :to="{
        name: 'create-challenge',
        params: { id: tournamentId },
        query: { forOthers: '1' },
      }"
      class="justify-center sm:self-start"
      data-test="challenge-create-for-others"
    />

    <section v-if="toAnswer.length > 0" data-test="challenges-to-answer">
      <h3 class="mb-2 text-sm font-semibold text-highlighted">{{ t('challengeList.toAnswer') }}</h3>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ChallengeCard v-for="c in toAnswer" :key="c.id" :challenge="c">
          <template #actions>
            <div class="mt-3 flex gap-2" @click.stop>
              <UButton
                block
                color="neutral"
                variant="outline"
                :loading="busy"
                :label="t('challengeActions.decline')"
                @click="answer(c, 'decline')"
              />
              <UButton
                block
                icon="i-fa7-solid:check"
                :loading="busy"
                :label="t('challengeActions.accept')"
                @click="answer(c, 'accept')"
              />
            </div>
          </template>
        </ChallengeCard>
      </div>
    </section>

    <section v-if="mine.length > 0" data-test="challenges-mine">
      <h3 class="mb-2 text-sm font-semibold text-highlighted">{{ t('challengeList.mine') }}</h3>
      <div class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ChallengeCard v-for="c in mine" :key="c.id" :challenge="c" />
      </div>
    </section>

    <section v-if="others.length > 0 || !hasOwn" data-test="challenges-ongoing">
      <h3 class="mb-2 text-sm font-semibold text-highlighted">
        {{ hasOwn ? t('challengeList.others') : t('challengeList.ongoing') }}
      </h3>
      <div v-if="others.length > 0" class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ChallengeCard v-for="c in others" :key="c.id" :challenge="c" />
      </div>
      <p v-else-if="!loading" class="text-sm text-muted">{{ t('challengeList.noOngoing') }}</p>
    </section>

    <section data-test="challenges-finished">
      <h3 class="mb-2 text-sm font-semibold text-highlighted">{{ t('challengeList.finished') }}</h3>
      <div v-if="finished.length > 0" class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ChallengeCard v-for="c in finished" :key="c.id" :challenge="c" />
      </div>
      <p v-else-if="!loading" class="text-sm text-muted">{{ t('challengeList.noFinished') }}</p>
      <div v-if="loadingMore" class="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2">
        <USkeleton v-for="i in 2" :key="i" class="h-32 w-full" />
      </div>
      <UButton
        v-else-if="loadMoreFailed"
        class="mt-3"
        block
        color="neutral"
        variant="ghost"
        :label="t('challengeList.loadMore')"
        @click="loadMore"
      />
      <!-- Recreated after each page, so it is observed again even when still in view. -->
      <div v-else-if="hasMore" ref="listEnd" class="h-px" data-test="challenges-list-end" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useIntersectionObserver } from '@vueuse/core'
import type { ChallengeSummary, ClientChallenge } from '@skol-arena/shared/types/index'
import { challengeApi } from '@/composables/challenge/challenge.api'
import { onChallengesUpdated, useChallengeActions } from '@/composables/challenge/challenge.service'
import { useAuth } from '@/composables/useAuth'
import { awaitsAnswerFrom, viewerSide } from '@/utils/challenge-display'
import ChallengeCard from './ChallengeCard.vue'

const PAGE = 20
/** The most challenges the server returns at once. */
const MAX_LIMIT = 50

const props = defineProps<{
  tournamentId: string
  /** The viewer can send challenges: offer one without going through a profile. */
  canCreate?: boolean
  /** The viewer runs the tournament: offer to set up a challenge between other players. */
  canManage?: boolean
  /** The viewer's counters, and what keeps them from sending a challenge now. */
  summary?: ChallengeSummary | null
}>()

const { t, locale } = useI18n()
const blockedLabel = computed(() => {
  const first = props.summary?.blockers[0]
  return first ? t(`challengeBlocker.${first}`) : null
})
const activeLabel = computed(() => {
  const quota = props.summary?.quota
  return quota ? t('challengeList.active', { count: quota.active, max: quota.maxActive }) : null
})
/** The day my weekly challenge comes back, once spent; null while it is available. */
const weeklyResetsAt = computed(() => {
  const quota = props.summary?.quota
  if (!quota || quota.weeklyUsed < quota.weeklyMax) return null
  return quota.weeklyResetsAt.toLocaleDateString(locale.value, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  })
})
const { busy, act } = useChallengeActions()

const toAnswer = ref<ClientChallenge[]>([])
const ongoing = ref<ClientChallenge[]>([])
const finished = ref<ClientChallenge[]>([])

const { appUser } = useAuth()
const isMine = (c: ClientChallenge) => viewerSide(c, appUser.value?.id) !== null
/** My challenges, series under way first. Those awaiting my answer have their own section. */
const mine = computed(() =>
  ongoing.value
    .filter((c) => isMine(c) && !awaitsAnswerFrom(c, appUser.value?.id))
    .sort((a, b) => Number(a.status === 'pending') - Number(b.status === 'pending')),
)
const others = computed(() => ongoing.value.filter((c) => !isMine(c)))
const hasOwn = computed(() => mine.value.length + toAnswer.value.length > 0)

const hasMore = ref(false)
const loading = ref(true)
const loadingMore = ref(false)
const loadMoreFailed = ref(false)
const listEnd = ref<HTMLElement | null>(null)

/** Reloads every page already shown, so a live update never folds the list back to the first one. */
async function reloadFinished() {
  const shown = finished.value.length
  const limit = shown > PAGE ? MAX_LIMIT : PAGE
  const pages = await Promise.all(
    Array.from({ length: Math.max(1, Math.ceil(shown / limit)) }, (_, i) =>
      challengeApi.list(props.tournamentId, {
        section: 'finished',
        limit,
        offset: i * limit,
      }),
    ),
  )
  finished.value = pages.flatMap((page) => page.data)
  hasMore.value = pages.at(-1)!.hasMore
  loadMoreFailed.value = false
}

async function loadMore() {
  if (loadingMore.value) return
  loadingMore.value = true
  loadMoreFailed.value = false
  const shown = finished.value
  try {
    const page = await challengeApi.list(props.tournamentId, {
      section: 'finished',
      limit: PAGE,
      offset: shown.length,
    })
    // Reloaded meanwhile: this page no longer follows what is on screen.
    if (finished.value !== shown) return
    finished.value = [...shown, ...page.data]
    hasMore.value = page.hasMore
  } catch {
    loadMoreFailed.value = true
  } finally {
    loadingMore.value = false
  }
}

// Watches the end of the list rather than the window: on mobile this list stays mounted
// next to other tabs, whose scrolling must not load it.
useIntersectionObserver(
  listEnd,
  (entries) => {
    if (entries.some((entry) => entry.isIntersecting)) void loadMore()
  },
  { rootMargin: '200px 0px' },
)

async function load() {
  try {
    const [mine, open] = await Promise.all([
      challengeApi.list(props.tournamentId, { section: 'to_answer' }),
      challengeApi.list(props.tournamentId, { section: 'ongoing' }),
      reloadFinished(),
    ])
    toAnswer.value = mine.data
    ongoing.value = open.data
  } finally {
    loading.value = false
  }
}

async function answer(challenge: ClientChallenge, action: 'accept' | 'decline') {
  if (await act(challenge, action)) await load()
}

onMounted(load)
onChallengesUpdated(() => props.tournamentId, load)
</script>
