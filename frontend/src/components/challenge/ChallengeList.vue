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

    <div
      v-if="summary?.quota || canCreate"
      class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"
    >
      <p v-if="summary?.quota" class="text-sm text-muted" data-test="challenge-quota">
        {{
          t('challengeList.active', { count: summary.quota.active, max: summary.quota.maxActive })
        }}
        ·
        {{
          t('challengeList.weekly', {
            state: t(
              summary.quota.weeklyUsed >= summary.quota.weeklyMax
                ? 'challengeList.weeklyUsed'
                : 'challengeList.weeklyFree',
            ),
          })
        }}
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

    <section data-test="challenges-ongoing">
      <h3 class="mb-2 text-sm font-semibold text-highlighted">{{ t('challengeList.ongoing') }}</h3>
      <div v-if="ongoing.length > 0" class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ChallengeCard v-for="c in ongoing" :key="c.id" :challenge="c" />
      </div>
      <p v-else-if="!loading" class="text-sm text-muted">{{ t('challengeList.noOngoing') }}</p>
    </section>

    <section data-test="challenges-finished">
      <h3 class="mb-2 text-sm font-semibold text-highlighted">{{ t('challengeList.finished') }}</h3>
      <div v-if="finished.length > 0" class="grid grid-cols-1 gap-3 md:grid-cols-2">
        <ChallengeCard v-for="c in finished" :key="c.id" :challenge="c" />
      </div>
      <p v-else-if="!loading" class="text-sm text-muted">{{ t('challengeList.noFinished') }}</p>
      <UButton
        v-if="hasMore"
        class="mt-3"
        block
        color="neutral"
        variant="ghost"
        :loading="loadingMore"
        :label="t('challengeList.loadMore')"
        @click="loadFinished(true)"
      />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import type { ChallengeSummary, ClientChallenge } from '@skol-arena/shared/types/index'
import { challengeApi } from '@/composables/challenge/challenge.api'
import { onChallengesUpdated, useChallengeActions } from '@/composables/challenge/challenge.service'
import ChallengeCard from './ChallengeCard.vue'

const PAGE = 20

const props = defineProps<{
  tournamentId: string
  /** The viewer can send challenges: offer one without going through a profile. */
  canCreate?: boolean
  /** The viewer's counters, and what keeps them from sending a challenge now. */
  summary?: ChallengeSummary | null
}>()

const { t } = useI18n()
const blockedLabel = computed(() => {
  const first = props.summary?.blockers[0]
  return first ? t(`challengeBlocker.${first}`) : null
})
const { busy, act } = useChallengeActions()

const toAnswer = ref<ClientChallenge[]>([])
const ongoing = ref<ClientChallenge[]>([])
const finished = ref<ClientChallenge[]>([])
const hasMore = ref(false)
const loading = ref(true)
const loadingMore = ref(false)

async function loadFinished(more = false) {
  loadingMore.value = more
  const offset = more ? finished.value.length : 0
  const page = await challengeApi.list(props.tournamentId, {
    section: 'finished',
    limit: PAGE,
    offset,
  })
  finished.value = more ? [...finished.value, ...page.data] : page.data
  hasMore.value = page.hasMore
  loadingMore.value = false
}

async function load() {
  try {
    const [mine, open] = await Promise.all([
      challengeApi.list(props.tournamentId, { section: 'to_answer' }),
      challengeApi.list(props.tournamentId, { section: 'ongoing' }),
      loadFinished(),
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
