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
        count-class="bg-gold-container text-on-gold-container"
      />

      <AnimatePresence
        :initial="false"
        as="ul"
        class="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-3"
      >
        <!-- Challenges first: they lapse, a reported match only waits. -->
        <motion.li
          v-for="challenge in challenges"
          :key="challenge.id"
          :initial="{ opacity: 0 }"
          :animate="{ opacity: 1 }"
          :exit="ROW_EXIT"
          :transition="SETTLE"
          class="flex flex-col gap-3 rounded-xl border border-outline-variant bg-surface-container p-3 md:col-span-2 md:flex-row md:items-center"
          data-test="awaiting-challenge"
        >
          <RouterLink
            :to="{
              name: 'challenge-detail',
              params: { id: challenge.tournamentId, challengeId: challenge.id },
            }"
            class="flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <PlayerAvatar
              v-if="challengerOf(challenge)"
              :name="challengerOf(challenge)!.displayName"
              :player-id="challengerOf(challenge)!.id"
              size="md"
            />
            <span class="min-w-0 flex-1">
              <span class="block truncate text-base font-semibold text-highlighted">
                {{ challengerLine(challenge) }}
              </span>
              <span class="mt-0.5 block truncate text-[13px] text-muted">
                {{ formatLabel(challenge.format) }} ·
                <span class="font-mono font-semibold text-match-win"
                  >+{{ myStakes(challenge).win }}</span
                >
                /
                <span class="font-mono font-semibold text-match-loss"
                  >−{{ myStakes(challenge).lose }} pts</span
                >
              </span>
            </span>
            <span
              class="inline-flex shrink-0 items-center gap-1 self-start rounded-full bg-gold-container px-2 py-0.5 text-[11px] font-semibold text-on-gold-container tabular-nums md:self-center"
            >
              <i class="fa fa-clock" aria-hidden="true"></i>
              {{ expiry(challenge) }}
            </span>
          </RouterLink>

          <SlideConfirm
            :label="t('awaitingResponse.slideToAcceptChallenge')"
            :on-confirm="() => acceptChallenge(challenge)"
            class="md:w-72 md:shrink-0"
          />
        </motion.li>

        <motion.li
          v-for="match in matches"
          :key="match.id"
          :initial="{ opacity: 0 }"
          :animate="{ opacity: 1 }"
          :exit="ROW_EXIT"
          :transition="SETTLE"
          class="flex items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low px-3 py-3 transition-colors duration-[120ms] hover:bg-surface-container"
        >
          <RouterLink
            :to="`/matches/${match.id}`"
            class="flex min-w-0 flex-1 items-center gap-3 rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <span
              class="flex size-10 shrink-0 items-center justify-center rounded-lg bg-surface-container-highest text-muted"
              aria-hidden="true"
            >
              <i class="fa-solid fa-flag-checkered"></i>
            </span>
            <span class="min-w-0">
              <span class="block truncate text-base font-semibold text-highlighted">
                <template v-for="(side, index) in match.sides" :key="side.position">
                  <span v-if="index > 0" class="px-1.5 text-muted">–</span>
                  <span :class="side.isWinner ? 'text-highlighted' : 'text-default'">{{
                    sideNames(side)
                  }}</span>
                  <span
                    v-if="match.tournament.scoreEnabled && side.score !== null"
                    class="font-mono ml-1.5 tabular-nums"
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

          <!-- No accept here: the row shows the score, not the whole entry, and a result
               is only accepted once it has been read on the match page. -->
          <i class="fa fa-chevron-right shrink-0 text-xs text-muted" aria-hidden="true"></i>
        </motion.li>
      </AnimatePresence>

      <!-- The header counts every match, the list shows a page: say what is left. A
           return to the home reloads it, so the next ones move up into view. -->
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
import PlayerAvatar from '@/components/PlayerAvatar.vue'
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
const { listMatches } = useMatchService()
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

const challengerOf = (challenge: ClientChallenge) =>
  challenge.participants.find((p) => p.id === challenge.challengerId)

function challengerLine(challenge: ClientChallenge) {
  const side = challengerOf(challenge)?.side ?? 'A'
  // A partner, or a challenger an admin named: nobody is challenging them.
  const onChallengerSide = viewerSide(challenge, appUser.value?.id) === side
  const players = playersOf(challenge, onChallengerSide ? (side === 'A' ? 'B' : 'A') : side)
  const names = players.map((p) => firstName(p.displayName)).join(' & ')
  if (onChallengerSide) return t('awaitingResponse.challengeAgainst', { names })
  return t('awaitingResponse.challengeFrom', { names }, players.length)
}

/** What the viewer stands to win and lose: the one figure that decides the answer. */
function myStakes(challenge: ClientChallenge) {
  return sideStakes(challenge, viewerSide(challenge, appUser.value?.id) ?? 'B')
}

function expiry(challenge: ClientChallenge) {
  const left = timeLeft(challenge.respondBy)
  return t('awaitingResponse.expiresIn', {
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
