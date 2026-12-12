<template>
  <div class="mx-auto w-full max-w-7xl space-y-8 px-4 py-5 md:px-6 md:py-8">
    <!-- Greeting -->
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <h1
          class="font-headline flex items-center gap-2.5 text-2xl font-bold text-highlighted sm:text-[28px] sm:leading-[34px]"
        >
          <!-- Only the solid Font Awesome set ships with the app: the outlined hand is drawn. -->
          <svg
            class="wave-hand size-7 shrink-0 text-gold"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
          >
            <path
              d="M18.5 11.5V6.5a1.5 1.5 0 0 0-3 0v4V4.5a1.5 1.5 0 0 0-3 0v6v-5a1.5 1.5 0 0 0-3 0v7l-1.9-1.9a1.5 1.5 0 0 0-2.2 2.1l3.8 4.5A5 5 0 0 0 13 19h1.5a4.5 4.5 0 0 0 4.5-4.5v-3a1.5 1.5 0 0 0-1.5-1.5"
            />
          </svg>
          <span class="min-w-0 wrap-break-word">{{ greeting }}</span>
        </h1>
        <p class="mt-1 text-sm text-muted">{{ t(`tournamentsView.taglines.${taglineKey}`) }}</p>
      </div>
      <UButton
        v-if="canManageTournaments"
        icon="i-fa7-solid:gear"
        variant="ghost"
        size="lg"
        class="min-h-11 min-w-11 shrink-0 justify-center"
        :aria-label="t('tournamentsView.adminTooltip')"
        to="/admin"
      >
        <span class="hidden sm:inline">{{ t('tournamentsView.adminTooltip') }}</span>
      </UButton>
    </div>

    <RewindPromoCard />

    <UAlert
      v-if="loadFailed"
      color="error"
      variant="subtle"
      icon="i-fa7-solid:triangle-exclamation"
      :title="t(allFailed ? 'tournamentsView.loadError.all' : 'tournamentsView.loadError.partial')"
      :description="t('tournamentsView.loadError.hint')"
      :actions="[
        {
          label: t('tournamentsView.loadError.retry'),
          icon: 'i-fa7-solid:arrows-rotate',
          color: 'error',
          variant: 'outline',
          loading: loading || seasonsLoading,
          onClick: load,
        },
      ]"
      orientation="horizontal"
      :ui="{ root: 'flex-col sm:flex-row', actions: 'sm:ms-auto' }"
    />

    <!-- Loading skeleton, shaped like the sections it replaces -->
    <template v-if="isLoading">
      <div class="space-y-3">
        <USkeleton class="h-[1.25rem] w-[12rem]" />
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
          <USkeleton v-for="i in 3" :key="i" class="h-[10.5rem] w-full rounded-2xl!" />
        </div>
      </div>
    </template>

    <template v-else>
      <!-- Results waiting on this player come first: answering them is the most
           frequent thing a player opens the app for. -->
      <AwaitingResponseStrip v-if="isAuthenticated" :season-ids="mySeasonIds" />

      <!-- My events. Dropped entirely when empty: a player with nothing joined
           should land straight on what there is to join. -->
      <section v-if="myEvents.length > 0" class="space-y-3">
        <SectionHeader
          icon="fa fa-user-check"
          :title="t('tournamentsView.myEvents.title')"
          :count="myEvents.length"
        />

        <!-- Same container as the discover grid: a carousel here would size its
             cards off a different width and the two sections would not match. -->
        <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3">
          <TournamentCard
            v-for="event in myEvents"
            :key="event.id"
            :tournament="event"
            :highlight="highlights[event.id]"
            variant="featured"
          />
        </div>
      </section>

      <!-- Filters -->
      <div
        v-if="modeFilters.length > 0 || disciplineFilters.length > 0"
        class="no-scrollbar -mx-4 flex items-center gap-2 overflow-x-auto px-4 md:mx-0 md:px-0"
      >
        <button
          v-for="tag in modeFilters"
          :key="`mode-${tag.key}`"
          type="button"
          class="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap min-h-11 rounded-full border px-4 transition duration-150 active:scale-95"
          :class="chipClass(selectedModes.includes(tag.key))"
          :aria-pressed="selectedModes.includes(tag.key)"
          @click="toggleMode(tag.key)"
        >
          <i :class="tag.icon" class="text-xs" aria-hidden="true"></i>
          <span class="font-label text-sm font-semibold">{{ tag.label }}</span>
        </button>

        <span
          v-if="modeFilters.length > 0 && disciplineFilters.length > 0"
          class="h-5 w-px shrink-0 bg-surface-container-high"
          aria-hidden="true"
        />

        <button
          v-for="discipline in disciplineFilters"
          :key="`discipline-${discipline.key}`"
          type="button"
          class="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap min-h-11 rounded-full border px-4 transition duration-150 active:scale-95"
          :class="chipClass(selectedDisciplines.includes(discipline.key))"
          :aria-pressed="selectedDisciplines.includes(discipline.key)"
          @click="toggleDiscipline(discipline.key)"
        >
          <i :class="discipline.icon" class="text-xs" aria-hidden="true"></i>
          <span class="font-label text-sm font-semibold">{{ discipline.label }}</span>
        </button>

        <button
          v-if="hasActiveFilters"
          type="button"
          class="flex shrink-0 cursor-pointer items-center gap-1.5 whitespace-nowrap min-h-11 rounded-full border border-outline-variant bg-surface-container-low px-4 text-muted transition duration-150 active:scale-95"
          @click="clearFilters"
        >
          <i class="fa fa-filter-circle-xmark text-xs" aria-hidden="true"></i>
          <span class="font-label text-sm font-semibold">{{
            t('tournamentsView.filters.reset')
          }}</span>
        </button>
      </div>

      <!-- Discover. Dropped when empty, but only once the player already has
           something above: with both sections gone the page would read as broken,
           so an empty hub still explains itself here. Kept as well when a filter
           is what emptied it, so the player can see why and reset. -->
      <section v-if="showDiscover" class="space-y-3">
        <SectionHeader
          icon="fa fa-compass"
          :title="t('tournamentsView.discover.title')"
          :count="discoverEvents.length || undefined"
        />

        <div
          v-if="discoverEvents.length > 0"
          class="grid grid-cols-1 gap-3 sm:grid-cols-2 md:gap-4 lg:grid-cols-3"
        >
          <TournamentCard v-for="event in discoverEvents" :key="event.id" :tournament="event" />
        </div>

        <EmptyState
          v-else
          icon="fa fa-trophy"
          :title="t('tournamentsView.empty.title')"
          :message="
            hasActiveFilters
              ? t('tournamentsView.empty.withFilters')
              : t('tournamentsView.empty.noFilters')
          "
          :action-label="hasActiveFilters ? t('tournamentsView.clearFilters') : undefined"
          action-icon="fa fa-filter-circle-xmark"
          @action="clearFilters"
        />
      </section>

      <!-- Archives -->
      <section v-if="archivedEvents.length > 0">
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-2 rounded-2xl border border-outline-variant bg-surface-container-low px-4 py-3 transition-colors hover:bg-surface-container"
          :aria-expanded="archivesOpen"
          @click="archivesOpen = !archivesOpen"
        >
          <i class="fa fa-box-archive text-muted" aria-hidden="true"></i>
          <span class="text-sm font-semibold text-white">
            {{ t('tournamentsView.archives.toggle', { count: archivedEvents.length }) }}
          </span>
          <i
            class="fa fa-chevron-down ml-auto text-xs text-muted transition-transform duration-200"
            :class="{ 'rotate-180': archivesOpen }"
            aria-hidden="true"
          ></i>
        </button>

        <div
          v-if="archivesOpen"
          class="mt-2 overflow-hidden rounded-2xl border border-outline-variant bg-surface-container-low"
        >
          <TournamentRow v-for="event in archivedEvents" :key="event.id" :tournament="event" />
        </div>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTournamentService } from '@/composables/tournament/tournament.service'
import { useRankedService } from '@/composables/ranked/ranked.service'
import { useAuth } from '@/composables/useAuth'
import { onReturn } from '@/composables/ui/onReturn'
import { useTournamentHighlights } from '@/composables/tournament/tournament-highlights.service'
import TournamentCard from '@/components/TournamentCard.vue'
import TournamentRow from '@/components/tournament/TournamentRow.vue'
import SectionHeader from '@/components/ui/SectionHeader.vue'
import EmptyState from '@/components/ui/EmptyState.vue'
import RewindPromoCard from '@/components/rewind/RewindPromoCard.vue'
import AwaitingResponseStrip from '@/components/match/AwaitingResponseStrip.vue'
import { MODE_STYLE } from '@/utils/mode-style'
import type { ClientTournamentSummary } from '@skol-arena/shared'

/**
 * A season that just ended is exactly when players come back to read the final
 * standings and their rewind, so a freshly finished event keeps its place in the
 * live sections instead of dropping straight into the archives.
 */
const RECENTLY_FINISHED_DAYS = 7
const GRACE_PERIOD_MS = RECENTLY_FINISHED_DAYS * 86_400_000

const GREETING_KEYS = ['salut', 'hey', 're', 'welcomeBack', 'goodToSeeYou'] as const
const TAGLINE_KEYS = ['rematch', 'climb', 'challenge', 'quickGame', 'goodSession'] as const

const { t } = useI18n()
const { tournaments, loading, error, listTournaments } = useTournamentService()
const { seasons, loading: seasonsLoading, error: seasonsError, loadSeasons } = useRankedService()
const { appUser, isSuperAdmin, isAuthenticated } = useAuth()
const { highlights, loadHighlights } = useTournamentHighlights()

const selectedModes = ref<string[]>([])
const selectedDisciplines = ref<string[]>([])
const archivesOpen = ref(false)

const canManageTournaments = computed(() => isAuthenticated.value && isSuperAdmin.value)
// Kept alive (AppWrapper): only the first load shows the skeleton, a refresh on return
// keeps the cards on screen.
const loadedOnce = ref(false)
const isLoading = computed(() => !loadedOnce.value && (loading.value || seasonsLoading.value))

const loadFailed = computed(() => Boolean(error.value || seasonsError.value))
const allFailed = computed(() => Boolean(error.value && seasonsError.value))

const displayName = computed(() => appUser.value?.displayName ?? '')
const firstName = computed(() => {
  return displayName.value.trim().split(/\s+/)[0]
})

// Drawn once when the view is created rather than inside the computed, so the
// greeting does not reshuffle on every unrelated re-render.
const pick = <T,>(keys: readonly T[]) =>
  keys[crypto.getRandomValues(new Uint32Array(1))[0]! % keys.length]!
const greetingKey = pick(GREETING_KEYS)
const taglineKey = pick(TAGLINE_KEYS)
const greeting = computed(() =>
  t(`tournamentsView.greetings.${greetingKey}`, { name: firstName.value }),
)

// `endDate` stands in for a finish timestamp, which the schema does not carry. A
// season stopped ahead of its planned end yields a negative delta and therefore
// counts as recent, which is the behaviour we want.
const isRecentlyFinished = (event: ClientTournamentSummary) =>
  event.status === 'finished' && Date.now() - new Date(event.endDate).getTime() < GRACE_PERIOD_MS

const isLive = (event: ClientTournamentSummary) => ['open', 'ongoing'].includes(event.status)

const allEvents = computed<ClientTournamentSummary[]>(() => {
  const visibleSeasons = isSuperAdmin.value
    ? seasons.value
    : seasons.value.filter((season) => season.status !== 'draft')

  // Live first, then the grace-period leftovers, each group most recent first.
  return [...tournaments.value, ...visibleSeasons].sort((a, b) => {
    const byGroup = Number(!isLive(a)) - Number(!isLive(b))
    if (byGroup !== 0) return byGroup
    return new Date(b.startDate).getTime() - new Date(a.startDate).getTime()
  })
})

const relevantEvents = computed(() =>
  allEvents.value.filter((event) => isLive(event) || isRecentlyFinished(event)),
)

const myEvents = computed(() => relevantEvents.value.filter((event) => event.isParticipant))

/** Challenges only live in ranked seasons, and only the player's own can wait on them. */
const mySeasonIds = computed(() =>
  myEvents.value.filter((event) => event.mode === 'ranked').map((event) => event.id),
)

/**
 * Everything the chips can actually act on. The joined events sit in their own
 * section above and are never filtered, so deriving the chips from the full list
 * would offer a mode or a discipline that can only ever return nothing.
 * Derived before the selection is applied, otherwise picking one chip would make
 * the others vanish.
 */
const discoverableEvents = computed(() =>
  relevantEvents.value.filter((event) => !event.isParticipant),
)

const modeFilters = computed(() => {
  const modes = new Set(discoverableEvents.value.map((event) => event.mode))
  const tags = [
    { key: 'ranked', label: t('tournamentsView.tags.ranked'), icon: MODE_STYLE.ranked.icon },
    {
      key: 'championship',
      label: t('tournamentsView.tags.championship'),
      icon: MODE_STYLE.championship.icon,
    },
    { key: 'bracket', label: t('tournamentsView.tags.bracket'), icon: MODE_STYLE.bracket.icon },
  ].filter((tag) => modes.has(tag.key as ClientTournamentSummary['mode']))
  // A single mode is not a choice, it is noise.
  return tags.length > 1 ? tags : []
})

const disciplineFilters = computed(() => {
  const byId = new Map<string, { key: string; label: string; icon: string }>()
  for (const event of discoverableEvents.value) {
    if (!event.discipline || byId.has(event.discipline.id)) continue
    byId.set(event.discipline.id, {
      key: event.discipline.id,
      label: event.discipline.name,
      icon: event.discipline.icon || 'fa fa-gamepad',
    })
  }
  // Same rule as the modes.
  return byId.size > 1 ? [...byId.values()] : []
})

const hasActiveFilters = computed(
  () => selectedModes.value.length > 0 || selectedDisciplines.value.length > 0,
)

const discoverEvents = computed(() =>
  discoverableEvents.value.filter((event) => {
    if (selectedModes.value.length > 0 && !selectedModes.value.includes(event.mode)) return false
    return (
      selectedDisciplines.value.length === 0 ||
      selectedDisciplines.value.includes(event.discipline?.id ?? '')
    )
  }),
)

const archivedEvents = computed(() =>
  allEvents.value.filter((event) => event.status === 'finished' && !isRecentlyFinished(event)),
)

// A failed load is not an empty instance: the error above already explains the gap.
const showDiscover = computed(
  () =>
    discoverEvents.value.length > 0 ||
    hasActiveFilters.value ||
    (myEvents.value.length === 0 && !loadFailed.value),
)

function chipClass(active: boolean): string {
  return active
    ? 'bg-primary-container border-primary text-on-primary-container'
    : 'bg-surface-container-low border-outline-variant text-muted hover:bg-surface-container-high'
}

function toggle(list: Ref<string[]>, key: string) {
  const index = list.value.indexOf(key)
  if (index === -1) list.value.push(key)
  else list.value.splice(index, 1)
}

const toggleMode = (key: string) => toggle(selectedModes, key)
const toggleDiscipline = (key: string) => toggle(selectedDisciplines, key)

function clearFilters() {
  selectedModes.value = []
  selectedDisciplines.value = []
}

function load() {
  // allSettled: listTournaments rethrows, and both failures are already in the services' error.
  Promise.allSettled([listTournaments(), loadSeasons()]).then(() => (loadedOnce.value = true))
  if (isAuthenticated.value) loadHighlights()
}

onMounted(load)
onReturn(load)
</script>

<style scoped>
/* Waves twice on arrival, then holds the resting tilt.
   `forwards` matters: without it the element hands back to the base rule when
   the animation ends, and that hand-off is what makes the hand hop. The last
   keyframe stays applied instead, so the animated and the idle states are the
   very same computed transform.
   The origin sits at the wrist, so the pivot stays put and only the fingers
   travel, which is what reads as a wave rather than a tilting sticker.
   The tilt is repeated on the base rule for the prefers-reduced-motion case in
   main.css, where the animation is collapsed to nothing. */
.wave-hand {
  display: inline-block;
  transform: rotate(12deg);
  transform-origin: 50% 90%;
  animation: wave 1.8s ease-in-out 1 forwards;
}

@keyframes wave {
  0%,
  60%,
  100% {
    transform: rotate(12deg);
  }
  10%,
  30%,
  50% {
    transform: rotate(28deg);
  }
  20%,
  40% {
    transform: rotate(-4deg);
  }
}
</style>
