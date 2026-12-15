<template>
  <div
    class="flex flex-col h-full bg-background"
    style="min-height: calc(100dvh - var(--app-header-h))"
  >
    <!-- Which tournament this is. The Info tab has its own header; every other tab
         would otherwise show a table with nothing saying which league it belongs to. -->
    <h1
      v-if="activeTab !== 'infos'"
      data-vt-title
      class="mx-4 mt-3 w-fit max-w-[calc(100%-2rem)] truncate font-headline text-lg leading-[25px] font-bold text-highlighted"
      data-testid="mobile-tournament-name"
    >
      {{ store.tournament!.name }}
    </h1>

    <!-- Content Area -->
    <!--
      A column, so the tabs holding a swipeable track can stretch down to the bottom nav:
      the track only reacts to gestures inside its own box, and a short list must not
      leave the rest of the screen dead to a swipe.
    -->
    <!-- Clears the nav, its safe area, and the install banner stacked on it in a browser. -->
    <div
      ref="contentAreaRef"
      class="flex-1 flex flex-col pb-[calc(5.5rem+env(safe-area-inset-bottom)+var(--install-banner-h,0px))]"
    >
      <!-- Tab: Detail & Navigation cards -->
      <div v-show="activeTab === 'infos'" class="space-y-4 p-4">
        <TournamentHeader
          :name="store.tournament!.name"
          :status="store.tournament!.status"
          :mode="store.tournament!.mode"
          :is-authenticated="store.isAuthenticated"
          :is-participant="store.isParticipant"
          :can-join="store.canJoinTournament"
          :can-leave="store.canLeaveTournament"
          :can-create-match="false"
          :items="store.menuItems"
          :joining="store.joining"
          :leaving="store.leaving"
          @join="store.joinTournament()"
          @leave="store.leaveTournament()"
        />

        <TournamentInfosTab />
      </div>

      <!-- Tab: Participants -->
      <div
        v-if="isVisited('participants')"
        v-show="activeTab === 'participants'"
        class="h-full p-4"
      >
        <TournamentParticipantsTab />
      </div>

      <!--
        Tab: Stats. No `h-full` here: a sticky child only sticks within its parent's box,
        and a height capped to the viewport would drop the switcher after one screen.
      -->
      <div v-if="isVisited('stats')" v-show="activeTab === 'stats'" class="flex-1 flex flex-col">
        <TournamentNotStarted v-if="store.hasNotStarted" />
        <!-- Sub-tabs: ranked + authenticated only. Mounted from the first visit onwards. -->
        <template v-else-if="hasStatsSubTabs">
          <SubTabTrack
            class="flex-1"
            :options="statsSubTabs"
            :model-value="statsSubTab"
            :enabled="statsDragEnabled"
            :scroll-root="contentAreaRef"
            @update:model-value="setStatsSubTab"
          >
            <template #profile>
              <MobileProfilePane />
            </template>
            <template #global>
              <TournamentStatsTab />
            </template>
          </SubTabTrack>
        </template>

        <!-- Non-ranked / unauthenticated -->
        <div v-else class="p-2">
          <TournamentStatsTab />
        </div>
      </div>

      <!-- Tab: Standings (championship only) -->
      <!-- No padding here: like the ranked leaderboard, the panes carry their own. -->
      <div
        v-if="store.tournament!.mode === 'championship' && isVisited('standings')"
        v-show="activeTab === 'standings'"
        class="flex-1 flex flex-col"
      >
        <TournamentNotStarted v-if="store.hasNotStarted" />
        <StandingsTable
          v-else
          class="flex-1"
          :tournament-id="store.tournamentId"
          :allow-draw="store.tournament!.allowDraw"
          :score-enabled="store.tournament!.scoreEnabled ?? true"
          :team-mode="store.tournament!.teamMode"
          :show-provisional-toggle="
            store.tournament!.validationMode !== 'none' && store.tournament!.status !== 'finished'
          "
          :tournament-config="toStandingsConfig(store.tournament!)"
          :current-user-id="store.appUser?.id"
          :refresh-key="store.standingsRefreshKey"
        />
      </div>

      <!-- Tab: Bracket -->
      <div
        v-if="store.tournament!.mode === 'bracket' && isVisited('bracket')"
        v-show="activeTab === 'bracket'"
        class="p-2"
      >
        <BracketView style="--bracket-sticky-top: var(--app-header-h)" />
      </div>

      <!-- Tab: Rounds (round robin / Swiss) -->
      <div
        v-if="store.hasRounds && isVisited('rounds')"
        v-show="activeTab === 'rounds'"
        class="p-2"
      >
        <TournamentRoundsTab />
      </div>

      <!-- Tab: Matches -->
      <div
        v-if="isVisited('matches') && store.challengesEnabled"
        v-show="activeTab === 'matches'"
        class="flex-1 flex flex-col"
      >
        <SubTabTrack
          class="flex-1"
          :options="matchesSubTabs"
          :model-value="matchesSubTab"
          :enabled="activeTab === 'matches'"
          :scroll-root="contentAreaRef"
          @update:model-value="setMatchesSubTab"
        >
          <template #matches>
            <div class="p-2"><MatchList v-bind="matchListProps" /></div>
          </template>
          <template #challenges>
            <div class="p-2">
              <ChallengeList
                :tournament-id="store.tournamentId"
                :can-create="store.canChallenge"
                :can-manage="store.canManageTournament"
                :summary="store.challengeSummary"
              />
            </div>
          </template>
        </SubTabTrack>
      </div>
      <div v-else-if="isVisited('matches')" v-show="activeTab === 'matches'" class="h-full p-2">
        <MatchList v-bind="matchListProps" />
      </div>

      <!-- Tab: Ranked leaderboard. Padding is left to the leaderboard itself: the
           switchable views need it inside each pane, so that two of them never touch
           while the finger drags between them. -->
      <div
        v-if="store.tournament!.mode === 'ranked' && isVisited('standings')"
        v-show="activeTab === 'standings'"
        class="flex-1 flex flex-col"
      >
        <TournamentNotStarted v-if="store.hasNotStarted" />
        <RankedLeaderboard
          v-else
          class="flex-1"
          :players="store.rankedLeaderboard"
          :provisional-players="store.rankedProvisionalLeaderboard"
          :season-mmr-players="store.rankedSeasonMmrLeaderboard"
          :tiers="store.rankedTiers"
          :placement-matches="store.rankedPlacementMatches"
          :loading="store.rankedLoading"
          :provisional-loading="store.rankedProvisionalLoading"
          :season-mmr-loading="store.rankedSeasonMmrLoading"
          :is-recalculating="store.isLeaderboardRecalculating"
          :current-user-id="store.appUser?.id"
          :show-mode-toggle="store.tournament!.validationMode !== 'none'"
          :show-season-stats="store.tournament!.status === 'finished'"
          :tournament-id="store.tournamentId"
          :challenge-blockers="store.challengesEnabled ? store.challengeBlockers : undefined"
          @load-provisional="store.loadProvisionalLeaderboard()"
          @load-season-stats="store.loadSeasonMmrLeaderboard()"
        />
      </div>
    </div>

    <!-- Bottom Navigation -->
    <MobileBottomNav
      :active-tab="activeTab"
      :tournament-mode="store.tournament!.mode"
      :team-mode="store.tournament!.teamMode"
      :is-authenticated="store.isAuthenticated"
      :can-create-match="store.canCreateMatch"
      :has-rounds="store.hasRounds"
      :matches-badge="store.challengeSummary?.toAnswerCount ?? 0"
      @navigate="handleNavigate"
      @create-match="handleCreateMatch"
    />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, defineAsyncComponent, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import { useSubTabs } from '@/composables/ui/useSubTabs'
import SubTabTrack from '@/components/ui/SubTabTrack.vue'
import ChallengeList from '@/components/challenge/ChallengeList.vue'
import TournamentHeader from '@/components/tournament/TournamentHeader.vue'
import TournamentNotStarted from '@/components/tournament/TournamentNotStarted.vue'
import { toStandingsConfig } from '@/utils/standings-config'
import TournamentInfosTab from '@/views/tournament/tabs/TournamentInfosTab.vue'
import MobileBottomNav from '@/components/tournament/mobile/MobileBottomNav.vue'

// One tab is on screen at a time, and each of these drags in something substantial —
// the standings their tabs and dialogs, the bracket its own renderer. Kept
// out of this chunk, they land while the reader is already looking at their tab.
const MatchList = defineAsyncComponent(() => import('@/components/MatchList.vue'))
const StandingsTable = defineAsyncComponent(
  () => import('@/components/tournament/StandingsTable.vue'),
)
const BracketView = defineAsyncComponent(() => import('@/components/bracket/BracketView.vue'))
const TournamentRoundsTab = defineAsyncComponent(
  () => import('@/views/tournament/tabs/TournamentRoundsTab.vue'),
)
const RankedLeaderboard = defineAsyncComponent(
  () => import('@/components/ranked/RankedLeaderboard.vue'),
)
const TournamentParticipantsTab = defineAsyncComponent(
  () => import('@/views/tournament/tabs/TournamentParticipantsTab.vue'),
)
const TournamentStatsTab = defineAsyncComponent(
  () => import('@/views/tournament/tabs/TournamentStatsTab.vue'),
)
const MobileProfilePane = defineAsyncComponent(
  () => import('@/components/tournament/mobile/MobileProfilePane.vue'),
)

const { t } = useI18n()

const route = useRoute()
const router = useRouter()
const store = useTournamentDetailStore()

const contentAreaRef = ref<HTMLElement | null>(null)

const activeTab = computed(() => (route.params.tab as string) || 'infos')

/** The career only exists for ranked seasons; every mode has a profile. */
function loadProfile() {
  return Promise.all([
    store.ensurePlayerProfile(),
    store.tournament?.mode === 'ranked' && store.ensurePlayerCareer(),
  ])
}

watch(
  () => activeTab.value === 'stats' && !!store.tournament,
  async (shouldLoad) => {
    if (shouldLoad) await loadProfile()
  },
  { immediate: true },
)

/**
 * The profile pane is about the viewer's own run of this competition, which only a
 * registered participant has. Offering it to anyone else costs a swipe that lands
 * on an empty pane, so a visitor gets the global stats alone.
 */
const hasStatsSubTabs = computed(() => store.isAuthenticated && store.isParticipant)

const statsSubTabs = computed(() => [
  { value: 'profile' as const, label: t('tournamentDetailMobile.myProfile') },
  { value: 'global' as const, label: t('tournamentDetailMobile.globalStats') },
])

const { active: statsSubTab, setActive: setStatsSubTab } = useSubTabs({
  options: statsSubTabs,
  queryKey: 'statsSub',
})

// Matches | Challenges, only in a ranked season with challenges on. Same query param as desktop.
const matchesSubTabs = computed(() => [
  { value: 'matches' as const, label: t('matchesSubTabs.matches') },
  {
    value: 'challenges' as const,
    label: t('matchesSubTabs.challenges'),
    badge: store.challengeSummary?.toAnswerCount,
  },
])
const { active: matchesSubTab, setActive: setMatchesSubTab } = useSubTabs({
  options: matchesSubTabs,
  queryKey: 'matchesSub',
})

const matchListProps = computed(() => ({
  tournamentId: store.tournamentId,
  bracketMode: store.tournament!.mode === 'bracket',
  players: store.participants.map((p) => ({ id: p.userId, displayName: p.user.displayName })),
  currentPlayerId: store.appUser?.id,
  allowDraw: store.tournament!.allowDraw,
  showDisputedFilter: store.canManageTournament,
  refreshKey: store.matchesRefreshKey,
}))

/**
 * A tab mounts on its first visit and stays mounted afterwards, so coming back is
 * instant while a tab that is never opened costs nothing — neither its chunk nor the
 * requests it would fire.
 */
const visitedTabs = ref(new Set<string>())
watch(activeTab, (tab) => visitedTabs.value.add(tab), { immediate: true })

function isVisited(tab: string): boolean {
  return visitedTabs.value.has(tab)
}

// The track stays mounted under the other tabs, where its gestures mean nothing.
const statsDragEnabled = computed(() => activeTab.value === 'stats')

function navigate(tab: string) {
  router.push({ name: 'tournament-tab', params: { id: store.tournamentId, tab } })
}

async function handleNavigate(tab: string) {
  navigate(tab)
  if (tab === 'stats') await loadProfile()
}

function handleCreateMatch() {
  router.push(`/tournaments/${store.tournamentId}/create-match`)
}
</script>
