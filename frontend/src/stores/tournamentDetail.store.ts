import { ref, computed } from 'vue'
import { i18n } from '@/i18n'
import { defineStore } from 'pinia'
import { useRouter } from 'vue-router'
import { useAuth } from '@/composables/useAuth'
import { useTournamentService } from '@/composables/tournament/tournament.service'
import { useParticipantService } from '@/composables/participant.service'
import {
  useRankedService,
  getCurrentWeekStart,
  splitByPlacement,
} from '@/composables/ranked/ranked.service'
import { useBracketService } from '@/composables/bracket/bracket.service'
import { useTournamentStatsService } from '@/composables/tournament/tournament-stats.service'
import { useBackgroundRefresh } from '@/composables/ui/useBackgroundRefresh'
import { playerApi } from '@/composables/player/player.api'
import { rankedApi } from '@/composables/ranked/ranked.api'
import {
  useChallengeAvailability,
  useChallengeSummary,
} from '@/composables/challenge/challenge.service'
import { careerPeak } from '@/composables/ranked/career'
import { calculateDuration } from '@/utils/DateUtils'
import { assignCompetitionRanks } from '@/utils/competition-rank'
import type {
  MmrChartPoint,
  PlayerCareerSeason,
  PlayerStatsResponse,
} from '@skol-arena/shared/types/index'
import { isGeneratedPairing } from '@skol-arena/shared/types/index'

/** `YYYY-MM-DD` of a date-only value, still a string or already revived to UTC midnight. */
function startDay(value: string | Date): string {
  return (typeof value === 'string' ? value : value.toISOString()).slice(0, 10)
}

function localDay(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

export const useTournamentDetailStore = defineStore('tournamentDetail', () => {
  const router = useRouter()
  const { isAuthenticated, appUser, userRole } = useAuth()

  const tournamentSvc = useTournamentService()
  const participantSvc = useParticipantService()
  const rankedSvc = useRankedService()
  const statsSvc = useTournamentStatsService()
  const bracketSvc = useBracketService()
  // Refreshes that happen under the reader — a tab return, a finalization landing
  // over the socket — swap the data with no warning. This makes them legible
  // without ever taking the current data off screen.
  const backgroundRefresh = useBackgroundRefresh()

  // Local state
  const tournamentId = ref('')
  const isInitialLoading = ref(true)
  const joining = ref(false)
  const leaving = ref(false)
  const profileChartHistory = ref<MmrChartPoint[]>([])
  // Keyed on the logged-in player, not on the tournament, so it survives
  // `resetTournamentScopedState`. Null means "not loaded yet"; an empty array is a
  // player with no ranked history.
  const playerCareer = ref<PlayerCareerSeason[] | null>(null)
  const playerStats = ref<PlayerStatsResponse | null>(null)
  // Whether the profile request has answered for this tournament. "No MMR this season"
  // is a claim about that answer, so it cannot be read off `rankedLoading`: every ranked
  // request shares that flag, and the weekly movers landing first would clear it while
  // the profile is still on its way.
  const playerProfileLoaded = ref(false)
  let playerProfileRequest: Promise<void> | null = null
  const isLeaderboardRecalculating = ref(false)
  // Bumped whenever the server-side match data may have moved. The match list owns
  // its own paging and filters, so it cannot be reloaded from here — it watches this
  // and refetches the range it already shows.
  const matchesRefreshKey = ref(0)
  // Same idea for the championship standings: StandingsTable owns its data and
  // refetches the views it already shows when this moves.
  const standingsRefreshKey = ref(0)
  // Week the cached weeklyMmrLeaders belongs to, so a session left open across the
  // Monday rollover doesn't keep rendering last week's movers.
  const weeklyMmrWeekStart = ref<number | null>(null)

  // Pass-through refs from services
  const tournament = tournamentSvc.currentTournament
  const error = tournamentSvc.error
  const participants = participantSvc.participants
  const participantCount = participantSvc.participantCount
  const loadingParticipants = participantSvc.loading
  const rankedLeaderboard = rankedSvc.leaderboard
  const rankedProvisionalLeaderboard = rankedSvc.provisionalLeaderboard
  const rankedSeasonMmrLeaderboard = rankedSvc.seasonMmrLeaderboard
  const rankedTiers = rankedSvc.tiers
  const rankedPlacementMatches = rankedSvc.placementMatches
  const playerMmr = rankedSvc.playerMmr
  const playerOpponentQuality = rankedSvc.playerOpponentQuality
  const weeklyMmrLeaders = rankedSvc.weeklyMmrLeaders
  const rankedLoading = rankedSvc.loading
  const rankedProvisionalLoading = rankedSvc.provisionalLoading
  const rankedSeasonMmrLoading = rankedSvc.seasonMmrLoading
  const tournamentStats = statsSvc.stats
  const tournamentStatsLoading = statsSvc.loading
  const statsError = statsSvc.error

  // Computed permissions
  const isParticipant = computed(() => participantSvc.isUserParticipant(appUser.value?.id))

  // Challenges exist in ranked seasons only; the summary also says whether they are on.
  const challengeTournamentId = computed(() =>
    tournament.value?.mode === 'ranked' && tournament.value.id === tournamentId.value
      ? tournamentId.value
      : null,
  )
  const { summary: challengeSummary, refresh: refreshChallengeSummary } =
    useChallengeSummary(challengeTournamentId)
  const challengesEnabled = computed(() => !!challengeSummary.value?.enabled)
  const canChallenge = computed(() => challengesEnabled.value && isParticipant.value)
  // Only fetched for a season whose challenges are on.
  const challengeAvailabilityId = computed(() =>
    challengesEnabled.value ? challengeTournamentId.value : null,
  )
  const { blockersById: challengeBlockers, refresh: refreshChallengeAvailability } =
    useChallengeAvailability(challengeAvailabilityId)

  const canJoinTournament = computed(
    () =>
      tournamentSvc.isTournamentOpenForJoin(tournament.value) && appUser.value?.role !== 'kiosk',
  )

  // Scheduled for later: no result can exist yet, so standings and stats have nothing to show.
  // An organizer may start early: once ongoing, the date no longer matters. The start is a
  // calendar day, compared with the local one (not UTC midnight).
  // shortcut: an `open` tournament that already took matches before its date still shows
  // "starts on"; check the match count here if organizers report it.
  const hasNotStarted = computed(() => {
    const t = tournament.value
    if (!t || (t.status !== 'draft' && t.status !== 'open')) return false
    return startDay(t.startDate) > localDay(new Date())
  })

  const canLeaveTournament = computed(() => tournamentSvc.canLeaveTournament(tournament.value))

  const canManageTournament = computed(() => {
    if (!isAuthenticated.value || !tournament.value) return false
    return tournamentSvc.canManageTournament(tournament.value)
  })

  const canCreateMatch = computed(() =>
    tournamentSvc.canCreateMatchInTournament(
      tournament.value,
      isAuthenticated.value,
      isParticipant.value,
      userRole.value,
    ),
  )

  /** Round robin or Swiss: the championship draws its matches round by round. */
  const hasRounds = computed(
    () =>
      tournament.value?.mode === 'championship' &&
      isGeneratedPairing(tournament.value.championshipConfig),
  )

  const tournamentDuration = computed(() => {
    if (!tournament.value) return ''
    return calculateDuration(tournament.value.startDate, tournament.value.endDate)
  })

  // Players still in placement hold no rank: the leaderboard lists them apart, so
  // the ranking is computed on the settled players only. Competition ranks, to
  // match what LeaderboardTierList renders — a tie must read the same in both.
  const playerLeaderboardRank = computed(() => {
    if (!appUser.value || !rankedLeaderboard.value.length) return undefined
    const { placed } = splitByPlacement(rankedLeaderboard.value, rankedPlacementMatches.value)
    const mine = assignCompetitionRanks(placed, (p) => p.currentMmr).find(
      ({ item }) => item.player?.id === appUser.value?.id,
    )
    return mine?.rank
  })

  /** The organizer's announcements dialog, opened from the overflow menu. */
  const announcementsOpen = ref(false)

  /** The bracket dialog on screen. BracketView renders it, the overflow menu opens it too. */
  const bracketDialog = ref<'generate' | 'delete' | null>(null)

  function openBracketDialog(dialog: 'generate' | 'delete') {
    bracketDialog.value = dialog
    router.push({ name: 'tournament-tab', params: { id: tournamentId.value, tab: 'bracket' } })
  }

  const menuItems = computed(() => {
    const items: { label: string; icon: string; command: () => void }[] = []
    if (canManageTournament.value) {
      // A ranked season is a tournament row, but it is not edited through the
      // tournament form: its own admin form is the only one exposing the ranked
      // settings, so send the user there instead of a form missing half the fields.
      const editPath =
        tournament.value?.mode === 'ranked'
          ? `/admin/ranked/${tournamentId.value}/edit`
          : `/admin/tournaments/${tournamentId.value}/edit`
      items.push(
        {
          label: i18n.global.t('common.edit'),
          icon: 'i-fa7-solid:pencil',
          command: () => router.push(editPath),
        },
        {
          label: i18n.global.t('tournamentDetailMenu.announcements'),
          icon: 'i-fa7-solid:bullhorn',
          command: () => {
            announcementsOpen.value = true
          },
        },
      )
      if (tournament.value?.voteConfig?.fairPlayEnabled) {
        items.push({
          label: i18n.global.t('tournamentDetailMenu.fairPlay'),
          icon: 'i-fa7-solid:handshake',
          command: () => router.push(`/tournaments/${tournamentId.value}/fair-play`),
        })
      }
      if (tournament.value?.mode) {
        items.push({
          label: i18n.global.t('tournamentDetailMenu.recalculatePoints'),
          icon: 'i-fa7-solid:calculator',
          command: () => recalculatePoints(),
        })
      }
      if (tournament.value?.mode === 'bracket' && bracketSvc.hasBracket.value) {
        items.push(
          {
            label: i18n.global.t('tournamentDetailMenu.refreshBracket'),
            icon: 'i-fa7-solid:arrows-rotate',
            command: () => reloadBracket(),
          },
          {
            label: i18n.global.t('tournamentDetailMenu.regenerateBracket'),
            icon: 'i-fa7-solid:sitemap',
            command: () => openBracketDialog('generate'),
          },
          {
            label: i18n.global.t('tournamentDetailMenu.deleteBracket'),
            icon: 'i-fa7-solid:trash',
            command: () => openBracketDialog('delete'),
          },
        )
      }
      items.push({
        label: i18n.global.t('tournamentDetailMenu.clearCache'),
        icon: 'i-fa7-solid:trash-can',
        command: () => clearCache(),
      })
    }
    if (isAuthenticated.value && isParticipant.value && canLeaveTournament.value) {
      items.push({
        label: i18n.global.t('tournamentDetailMenu.leave'),
        icon: 'i-fa7-solid:user-minus',
        command: () => leaveTournament(),
      })
    }
    return items
  })

  // Actions

  // One store serves every tournament page and the components outside them, and it is never
  // disposed. Clear every tournament-scoped cache here, otherwise the `ensure*` guards
  // below short-circuit and render the previous tournament's data.
  function resetTournamentScopedState() {
    weeklyMmrLeaders.value = null
    weeklyMmrWeekStart.value = null
    tournamentStats.value = null
    playerMmr.value = null
    playerStats.value = null
    playerProfileLoaded.value = false
    playerProfileRequest = null
    profileChartHistory.value = []
    rankedLeaderboard.value = []
    rankedProvisionalLeaderboard.value = []
    rankedSeasonMmrLeaderboard.value = []
    isLeaderboardRecalculating.value = false
    bracketSvc.clearBracket()
    bracketDialog.value = null
  }

  // The caches outlive the page, so every `ensure*` guard below short-circuits on them when
  // the same tournament is opened again, showing pre-match MMR, weekly gain and stats.
  // The WS refresh doesn't cover it: the page was gone when `leaderboard_updated` fired.
  // initialize() already refetches the tournament, the participants and the leaderboard, so
  // revalidate the rest here.
  async function revalidateWarmCaches() {
    const promises: Promise<unknown>[] = []
    // Every mode loads the player's stats with the profile; a ranked one adds the MMR.
    if (playerStats.value !== null) promises.push(reloadPlayerProfile())
    if (tournamentStats.value !== null) promises.push(reloadStats())
    if (weeklyMmrLeaders.value !== null) promises.push(reloadWeeklyMmrLeaders())
    await Promise.all(promises)
  }

  async function initialize(id: string) {
    const isSameTournament = id === tournamentId.value
    if (!isSameTournament) resetTournamentScopedState()
    tournamentId.value = id
    isInitialLoading.value = true
    try {
      await tournamentSvc.loadTournamentWithErrorHandling(id)
      // The mode decides what else to fetch; past that, nothing depends on anything.
      if (tournament.value) {
        // Not awaited: only its own tab shows it, with its own spinner.
        if (tournament.value.mode === 'bracket') void reloadBracket()
        await Promise.all([
          participantSvc.getTournamentParticipants(id),
          tournament.value.mode === 'ranked' ? rankedSvc.loadLeaderboard(id) : null,
          isSameTournament ? revalidateWarmCaches() : null,
        ])
      }
    } finally {
      isInitialLoading.value = false
    }
  }

  async function joinTournament() {
    try {
      joining.value = true
      await participantSvc.joinTournamentAndReload(tournamentId.value)
    } finally {
      joining.value = false
    }
  }

  async function leaveTournament() {
    try {
      leaving.value = true
      await participantSvc.leaveTournamentAndReload(tournamentId.value)
    } finally {
      leaving.value = false
    }
  }

  async function reloadBracket() {
    // The service has already told the user about a failure.
    await bracketSvc.loadBracket(tournamentId.value).catch(() => undefined)
  }

  async function reloadParticipants() {
    await participantSvc.getTournamentParticipants(tournamentId.value)
  }

  async function recalculatePoints() {
    await tournamentSvc.recalculatePoints(tournamentId.value)
  }

  async function clearCache() {
    await tournamentSvc.clearCache(tournamentId.value)
  }

  async function ensureLeaderboard() {
    if (!tournamentId.value) return
    if (!rankedLeaderboard.value.length) {
      await rankedSvc.loadLeaderboard(tournamentId.value)
    }
  }

  // MMR only exists in ranked seasons: elsewhere the profile loads the player's stats
  // alone, since a ranked endpoint called with a championship id 404s on a good day.
  // Several callers fire on the same tick (the tab watch, the navigation handler), so
  // they share the request in flight instead of each sending their own.
  async function ensurePlayerProfile() {
    if (!tournamentId.value || !appUser.value?.id) return
    const ranked = tournament.value?.mode === 'ranked'
    if (ranked ? playerMmr.value : playerProfileLoaded.value) return
    playerProfileRequest ??= loadPlayerProfile(tournamentId.value, appUser.value.id, ranked)
    await playerProfileRequest
  }

  async function loadPlayerProfile(seasonId: string, playerId: string, ranked: boolean) {
    try {
      const [chartHistory] = await Promise.all([
        ranked ? rankedSvc.loadPlayerMmr(seasonId, playerId) : Promise.resolve([]),
        playerApi.getStats(playerId, { tournamentId: seasonId }).then((s) => {
          playerStats.value = s
        }),
      ])
      profileChartHistory.value = chartHistory
      // A request started for the previous tournament must not vouch for this one. A
      // failed one leaves it unloaded, so the next visit to the pane tries again.
      if (tournamentId.value === seasonId) playerProfileLoaded.value = true
    } finally {
      if (tournamentId.value === seasonId) playerProfileRequest = null
    }
  }

  async function loadPlayerCareer() {
    if (!appUser.value?.id) return
    if (tournament.value?.mode !== 'ranked') return
    try {
      playerCareer.value = (await rankedApi.getPlayerCareer(appUser.value.id)).seasons
    } catch {
      playerCareer.value = []
    }
  }

  async function ensurePlayerCareer() {
    if (playerCareer.value !== null) return
    await loadPlayerCareer()
  }

  // The discipline this season is played under. Read off the career payload when it
  // covers the season, since that is the snapshot the aggregates are computed from;
  // the tournament's own discipline is the fallback.
  const currentDisciplineId = computed(() => {
    const current = playerCareer.value?.find((season) => season.seasonId === tournamentId.value)
    return (current ? current.discipline?.id : tournament.value?.disciplineId) ?? null
  })

  /** The player's all-time record on this discipline's ladder. */
  const playerCareerPeak = computed(() =>
    currentDisciplineId.value
      ? careerPeak(playerCareer.value ?? [], currentDisciplineId.value)
      : null,
  )

  /**
   * Whether the player has ever run this discipline's ladder. The career link opens a
   * page already filtered on that discipline, so without a single run there it leads
   * to an empty card — the common case for someone opening a season they never played.
   */
  const hasDisciplineCareer = computed(() => {
    const seasons = playerCareer.value ?? []
    if (!currentDisciplineId.value) return seasons.length > 0
    return seasons.some((season) => season.discipline?.id === currentDisciplineId.value)
  })

  async function ensureStats() {
    if (!tournamentId.value) return
    if (!tournamentStats.value) {
      await statsSvc.loadStats(tournamentId.value)
    }
  }

  async function loadWeeklyMmr() {
    await rankedSvc.loadWeeklyMmrLeaders(tournamentId.value)
    weeklyMmrWeekStart.value = getCurrentWeekStart().getTime()
  }

  // MMR only exists in ranked seasons, so the weekly ranking is fetched on demand
  // rather than bundled into the (cached, mode-agnostic) tournament stats payload.
  async function ensureWeeklyMmrLeaders() {
    if (!tournamentId.value || tournament.value?.mode !== 'ranked') return
    if (!weeklyMmrLeaders.value || weeklyMmrWeekStart.value !== getCurrentWeekStart().getTime()) {
      await loadWeeklyMmr()
    }
  }

  async function reloadWeeklyMmrLeaders() {
    if (!tournamentId.value || tournament.value?.mode !== 'ranked') return
    await loadWeeklyMmr()
  }

  async function reloadPlayerProfile() {
    if (!tournamentId.value || !appUser.value?.id) return
    const ranked = tournament.value?.mode === 'ranked'
    const [chartHistory] = await Promise.all([
      ranked ? rankedSvc.loadPlayerMmr(tournamentId.value, appUser.value.id) : Promise.resolve([]),
      playerApi.getStats(appUser.value.id, { tournamentId: tournamentId.value }).then((s) => {
        playerStats.value = s
      }),
      // A rated match can break the all-time record, so the career is refreshed
      // with the profile rather than left on the value fetched at mount.
      !ranked || playerCareer.value === null ? Promise.resolve() : loadPlayerCareer(),
    ])
    profileChartHistory.value = chartHistory
    playerProfileLoaded.value = true
  }

  async function refreshSilently() {
    if (!tournamentId.value) return
    await backgroundRefresh.run(async () => {
      const promises: Promise<unknown>[] = [reloadTournament(), reloadParticipants()]
      if (tournament.value?.mode === 'ranked' && rankedLeaderboard.value.length) {
        promises.push(reloadLeaderboard())
      }
      if (tournament.value?.mode === 'bracket') promises.push(reloadBracket())
      if (playerStats.value !== null) {
        promises.push(reloadPlayerProfile())
      }
      if (tournamentStats.value !== null) {
        promises.push(reloadStats())
      }
      if (weeklyMmrLeaders.value !== null) {
        promises.push(reloadWeeklyMmrLeaders())
      }
      await Promise.all(promises)
      matchesRefreshKey.value += 1
      // A kept-alive standings table missed what happened on the pages in between.
      standingsRefreshKey.value += 1
    })
  }

  /**
   * The season's numbers just moved server-side. Same fan-out as a silent refresh
   * minus the tournament row itself, and carrying the same indicator: this is the
   * most common way the data changes while someone is looking at it.
   */
  async function refreshAfterLeaderboardUpdate() {
    if (!tournamentId.value) return
    await backgroundRefresh.run(async () => {
      const promises: Promise<unknown>[] = [reloadLeaderboard()]
      // Already shown once: it must not stay on a ranking that has moved since.
      if (rankedProvisionalLeaderboard.value.length) promises.push(loadProvisionalLeaderboard())
      if (playerStats.value !== null) promises.push(reloadPlayerProfile())
      if (tournamentStats.value !== null) promises.push(reloadStats())
      if (weeklyMmrLeaders.value !== null) promises.push(reloadWeeklyMmrLeaders())
      // A player leaving placement becomes challengeable.
      if (challengesEnabled.value) promises.push(refreshChallengeAvailability())
      await Promise.all(promises)
      // A finalization is exactly the moment a new match must show up in the list.
      matchesRefreshKey.value += 1
    })
  }

  async function reloadTournament() {
    if (!tournamentId.value) return
    await tournamentSvc.loadTournamentWithErrorHandling(tournamentId.value)
  }

  async function reloadStats() {
    if (!tournamentId.value) return
    await statsSvc.loadStats(tournamentId.value)
  }

  async function reloadLeaderboard() {
    if (!tournamentId.value) return
    await rankedSvc.loadLeaderboard(tournamentId.value)
  }

  async function loadProvisionalLeaderboard() {
    if (!tournamentId.value) return
    await rankedSvc.loadProvisionalLeaderboard(tournamentId.value)
  }

  async function loadSeasonMmrLeaderboard() {
    if (!tournamentId.value) return
    await rankedSvc.loadSeasonMmrLeaderboard(tournamentId.value)
  }

  return {
    // Identity
    tournamentId,
    // Challenges
    challengeSummary,
    challengesEnabled,
    canChallenge,
    challengeBlockers,
    refreshChallengeSummary,
    // UI state
    isInitialLoading,
    joining,
    leaving,
    isRefreshing: backgroundRefresh.isRefreshing,
    justRefreshed: backgroundRefresh.justRefreshed,
    // Tournament
    tournament,
    error,
    tournamentDuration,
    // Participants
    participants,
    participantCount,
    loadingParticipants,
    // Ranked
    rankedLeaderboard,
    rankedProvisionalLeaderboard,
    rankedSeasonMmrLeaderboard,
    rankedTiers,
    rankedPlacementMatches,
    playerMmr,
    playerOpponentQuality,
    playerStats,
    playerProfileLoaded,
    rankedLoading,
    rankedProvisionalLoading,
    rankedSeasonMmrLoading,
    isLeaderboardRecalculating,
    matchesRefreshKey,
    standingsRefreshKey,
    profileChartHistory,
    playerCareer,
    playerCareerPeak,
    hasDisciplineCareer,
    currentDisciplineId,
    ensurePlayerCareer,
    playerLeaderboardRank,
    weeklyMmrLeaders,
    // Tournament stats
    tournamentStats,
    tournamentStatsLoading,
    statsError,
    // Computed permissions
    isParticipant,
    canJoinTournament,
    hasNotStarted,
    canLeaveTournament,
    canManageTournament,
    canCreateMatch,
    hasRounds,
    menuItems,
    announcementsOpen,
    // Bracket
    bracketData: bracketSvc.bracketData,
    bracketLoading: bracketSvc.loading,
    bracketDialog,
    // Auth pass-through
    isAuthenticated,
    appUser,
    // Actions
    initialize,
    joinTournament,
    leaveTournament,
    reloadParticipants,
    reloadBracket,
    checkCanGenerateBracket: bracketSvc.checkCanGenerate,
    generateBracket: bracketSvc.generateBracket,
    regenerateBracket: bracketSvc.regenerateBracket,
    deleteBracket: bracketSvc.deleteBracket,
    recalculatePoints,
    clearCache,
    ensureLeaderboard,
    ensurePlayerProfile,
    ensureStats,
    ensureWeeklyMmrLeaders,
    reloadWeeklyMmrLeaders,
    reloadTournament,
    reloadStats,
    reloadLeaderboard,
    reloadPlayerProfile,
    refreshSilently,
    refreshAfterLeaderboardUpdate,
    loadProvisionalLeaderboard,
    loadSeasonMmrLeaderboard,
  }
})
