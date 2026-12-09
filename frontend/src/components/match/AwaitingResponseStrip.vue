<template>
  <AnimatePresence :initial="false">
    <motion.section
      v-if="total > 0"
      key="strip"
      class="space-y-3 overflow-hidden"
      aria-live="polite"
      :exit="{ opacity: 0, height: 0, transition: LEAVE }"
    >
      <SectionHeader
        icon="fa fa-hourglass-half"
        :title="t('awaitingResponse.title')"
        :count="total"
      />

      <AnimatePresence
        :initial="false"
        as="ul"
        class="divide-y divide-slate-700/30 overflow-hidden rounded-xl border border-slate-700/30 bg-slate-800"
      >
        <!-- Challenges first: they lapse, a reported match only waits. -->
        <motion.li
          v-for="challenge in challenges"
          :key="challenge.id"
          :initial="{ opacity: 0 }"
          :animate="{ opacity: 1 }"
          :exit="ROW_EXIT"
          :transition="SETTLE"
          class="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap"
          data-test="awaiting-challenge"
        >
          <RouterLink
            :to="{
              name: 'challenge-detail',
              params: { id: challenge.tournamentId, challengeId: challenge.id },
            }"
            class="flex min-w-0 flex-1 basis-full items-center gap-3 rounded-md sm:basis-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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

          <SlideConfirm
            :label="t('awaitingResponse.slideToAcceptChallenge')"
            color="warning"
            :on-confirm="() => acceptChallenge(challenge)"
            class="sm:w-60 sm:shrink-0"
          />
        </motion.li>

        <motion.li
          v-for="match in matches"
          :key="match.id"
          :initial="{ opacity: 0 }"
          :animate="{ opacity: 1 }"
          :exit="ROW_EXIT"
          :transition="SETTLE"
          class="flex flex-wrap items-center gap-3 px-4 py-3 sm:flex-nowrap"
        >
          <RouterLink
            :to="`/matches/${match.id}`"
            class="flex min-w-0 flex-1 basis-full items-center gap-3 rounded-md sm:basis-auto focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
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

          <SlideConfirm
            :label="t('matchConfirmation.slideToAccept')"
            :on-confirm="() => accept(match)"
            class="sm:w-60 sm:shrink-0"
          />
        </motion.li>
      </AnimatePresence>

      <!-- The header counts every match, the list shows a page: say what is left. Each
           answer reloads the page, so the next ones move up into view. -->
      <p v-if="hiddenMatches > 0" class="px-1 text-sm text-muted" data-test="awaiting-more">
        {{ t('awaitingResponse.moreMatches', { n: hiddenMatches }, hiddenMatches) }}
      </p>
    </motion.section>
  </AnimatePresence>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { AnimatePresence, motion } from 'motion-v'
import { useI18n } from 'vue-i18n'
import { formatDistanceToNowStrict } from 'date-fns'
import type { ClientChallenge, ClientMatchCard, MatchCardSide } from '@skol-arena/shared'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import SlideConfirm from '@/components/ui/SlideConfirm.vue'
import { onReturn } from '@/composables/ui/onReturn'
import { SETTLE } from '@/components/ui/motion-presets'
import { useMatchService } from '@/composables/match/match.service'
import {
  listChallengesToAnswer,
  useChallengeActions,
} from '@/composables/challenge/challenge.service'
import { useAuth } from '@/composables/useAuth'
import { dateFnsLocaleFor } from '@/utils/DateFnsLocale'
import { formatLabel, playersOf, sideStakes, timeLeft, viewerSide } from '@/utils/challenge-display'

const PAGE_SIZE = 5
// An answered row lingers long enough to read the slide's "done", then folds away.
const LEAVE = { ...SETTLE, delay: 0.35 }
const ROW_EXIT = { opacity: 0, height: 0, paddingTop: 0, paddingBottom: 0, transition: LEAVE }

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

const matches = ref<ClientMatchCard[]>([])
const matchTotal = ref(0)
const challenges = ref<ClientChallenge[]>([])

const total = computed(() => matchTotal.value + challenges.value.length)
const hiddenMatches = computed(() => matchTotal.value - matches.value.length)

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

// The slide is the confirmation: what is at stake already sits on the row it ends.
async function accept(match: ClientMatchCard) {
  // respondToMatch toasts a failure and rethrows: the slide shakes and the row stays.
  await respondToMatch(match.id, { type: 'agree' })
  // Reloaded rather than spliced, so a match beyond the first page moves up into view.
  await loadMatches()
}

async function acceptChallenge(challenge: ClientChallenge) {
  // act() toasts both outcomes; a failure leaves the row for a retry.
  if (!(await act(challenge, 'accept'))) throw new Error('challenge not accepted')
  await loadChallenges()
}

const load = () => Promise.all([loadMatches(), loadChallenges()])
onMounted(load)
// The home is kept alive: a match answered from its own page must not linger here.
onReturn(load)
</script>
