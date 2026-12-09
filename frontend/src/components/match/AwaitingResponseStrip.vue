<template>
  <section v-if="total > 0" class="space-y-3" aria-live="polite">
    <SectionHeader
      icon="fa fa-hourglass-half"
      :title="t('awaitingResponse.title')"
      :count="total"
    />

    <ul
      class="divide-y divide-slate-700/30 overflow-hidden rounded-xl border border-slate-700/30 bg-slate-800"
    >
      <!-- Challenges first: they lapse, a reported match only waits. -->
      <li
        v-for="challenge in challenges"
        :key="challenge.id"
        class="flex items-center gap-3 px-4 py-3"
        data-test="awaiting-challenge"
      >
        <RouterLink
          :to="{
            name: 'challenge-detail',
            params: { id: challenge.tournamentId, challengeId: challenge.id },
          }"
          class="flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-orange-500/15 text-orange-400"
            aria-hidden="true"
          >
            <i class="fa-solid fa-khanda"></i>
          </span>
          <span class="min-w-0">
            <span class="block truncate text-base font-semibold text-white">
              {{ challengerLine(challenge) }}
            </span>
            <span class="mt-0.5 block truncate text-sm text-muted">
              {{ challengeMeta(challenge) }}
            </span>
          </span>
        </RouterLink>

        <UButton
          :label="t('awaitingResponse.acceptChallenge')"
          :aria-label="t('awaitingResponse.acceptChallenge')"
          :ui="{ label: 'max-sm:sr-only' }"
          icon="i-fa7-solid:khanda"
          color="warning"
          variant="soft"
          size="lg"
          class="min-h-11 shrink-0"
          :loading="busyId === challenge.id"
          :disabled="busyId !== null && busyId !== challenge.id"
          @click="acceptChallenge(challenge)"
        />
      </li>

      <li v-for="match in matches" :key="match.id" class="flex items-center gap-3 px-4 py-3">
        <RouterLink
          :to="`/matches/${match.id}`"
          class="flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <span
            class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary-500/15 text-primary-300"
            aria-hidden="true"
          >
            <i class="fa-solid fa-flag-checkered"></i>
          </span>
          <span class="min-w-0">
            <span class="block truncate text-base font-semibold text-white">
              <template v-for="(side, index) in match.sides" :key="side.position">
                <span v-if="index > 0" class="px-1.5 text-muted">–</span>
                <span :class="side.isWinner ? 'text-white' : 'text-slate-300'">{{
                  sideNames(side)
                }}</span>
                <span
                  v-if="match.tournament.scoreEnabled && side.score !== null"
                  class="ml-1.5 tabular-nums"
                  >{{ side.score }}</span
                >
              </template>
            </span>
            <!-- Time first: on a phone the tournament name is what truncates. -->
            <span class="mt-0.5 block truncate text-sm text-muted">
              {{ playedAgo(match.playedAt) }} · {{ match.tournament.name }}
            </span>
          </span>
        </RouterLink>

        <UButton
          :label="t('matchConfirmation.acceptBtn')"
          :aria-label="t('matchConfirmation.acceptBtn')"
          :ui="{ label: 'max-sm:sr-only' }"
          icon="i-fa7-solid:check"
          variant="soft"
          size="lg"
          class="min-h-11 shrink-0"
          :loading="busyId === match.id"
          :disabled="busyId !== null && busyId !== match.id"
          @click="accept(match)"
        />
      </li>
    </ul>
  </section>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { formatDistanceToNowStrict } from 'date-fns'
import type { ClientChallenge, ClientMatchCard, MatchCardSide } from '@skol-arena/shared'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import { useMatchService } from '@/composables/match/match.service'
import {
  listChallengesToAnswer,
  useChallengeActions,
} from '@/composables/challenge/challenge.service'
import { useAuth } from '@/composables/useAuth'
import { useConfirmDialog } from '@/composables/useConfirmDialog'
import { dateFnsLocaleFor } from '@/utils/DateFnsLocale'
import { formatLabel, playersOf, sideStakes, timeLeft, viewerSide } from '@/utils/challenge-display'

const PAGE_SIZE = 5

const props = withDefaults(
  defineProps<{
    /** Ranked seasons the player is in: where challenges can be waiting for them. */
    seasonIds?: string[]
  }>(),
  { seasonIds: () => [] },
)

const { t, locale } = useI18n()
const { listMatches, respondToMatch } = useMatchService()
const { act } = useChallengeActions()
const { appUser } = useAuth()
const confirm = useConfirmDialog()

const matches = ref<ClientMatchCard[]>([])
const matchTotal = ref(0)
const challenges = ref<ClientChallenge[]>([])
const busyId = ref<string | null>(null)

const total = computed(() => matchTotal.value + challenges.value.length)

// First names rather than the three-letter short names: a player recognises a person, not a code.
const firstName = (displayName: string) => displayName.trim().split(/\s+/)[0]
const sideNames = (side: MatchCardSide) =>
  side.players.map((p) => firstName(p.displayName)).join(' & ')

const playedAgo = (date: Date) =>
  formatDistanceToNowStrict(date, { addSuffix: true, locale: dateFnsLocaleFor(locale.value) })

function challengerLine(challenge: ClientChallenge) {
  const side = challenge.participants.find((p) => p.id === challenge.challengerId)?.side ?? 'A'
  const players = playersOf(challenge, side)
  const names = players.map((p) => firstName(p.displayName)).join(' & ')
  return t('awaitingResponse.challengeFrom', { names }, players.length)
}

/** What the viewer stands to win and lose: the one figure that decides the answer. */
function myStakes(challenge: ClientChallenge) {
  return sideStakes(challenge, viewerSide(challenge, appUser.value?.id) ?? 'B')
}

function challengeMeta(challenge: ClientChallenge) {
  const { win, lose } = myStakes(challenge)
  const left = timeLeft(challenge.respondBy)
  return t('awaitingResponse.challengeMeta', {
    format: formatLabel(challenge.format),
    win: `+${win}`,
    lose: `−${lose}`,
    left: t(`challengeCard.left.${left.unit}`, { n: left.count }),
  })
}

async function loadMatches() {
  try {
    const page = await listMatches({ awaitingMe: 'true', limit: PAGE_SIZE })
    matches.value = page.data
    matchTotal.value = page.total
  } catch {
    // The strip is a shortcut, not the page: the home stays usable without it and the
    // same matches remain reachable from their tournament.
    matches.value = []
    matchTotal.value = 0
  }
}

async function loadChallenges() {
  challenges.value = props.seasonIds.length > 0 ? await listChallengesToAnswer(props.seasonIds) : []
}

async function accept(match: ClientMatchCard) {
  const ok = await confirm({
    title: t('matchConfirmation.dialogAcceptTitle'),
    message: t('matchConfirmation.confirmationIrreversible'),
    confirmLabel: t('matchConfirmation.confirmAcceptanceBtn'),
  })
  if (!ok) return

  busyId.value = match.id
  try {
    await respondToMatch(match.id, { type: 'agree' })
    // Reloaded rather than spliced, so a match beyond the first page moves up into view.
    await loadMatches()
  } catch {
    // respondToMatch already toasted the failure; the row stays so the player can retry.
  } finally {
    busyId.value = null
  }
}

async function acceptChallenge(challenge: ClientChallenge) {
  const { win, lose } = myStakes(challenge)
  const ok = await confirm({
    title: t('awaitingResponse.dialogChallengeTitle'),
    message: t('awaitingResponse.dialogChallengeMessage', { win, lose }),
    confirmLabel: t('awaitingResponse.acceptChallenge'),
  })
  if (!ok) return

  busyId.value = challenge.id
  // act() toasts both outcomes; a failure leaves the row for a retry.
  if (await act(challenge, 'accept')) await loadChallenges()
  busyId.value = null
}

onMounted(() => Promise.all([loadMatches(), loadChallenges()]))
</script>
