<template>
  <div class="space-y-4 sm:space-y-6">
    <!-- Dates: same card chrome as the links below, but nothing to open. -->
    <div
      class="flex items-center gap-3 p-4 sm:p-5 bg-surface-container-low rounded-xl border border-outline-variant"
      data-testid="tournament-dates"
    >
      <div
        class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-mode-championship-container flex items-center justify-center shrink-0"
      >
        <i class="fa fa-calendar-days text-mode-championship text-sm sm:text-base" />
      </div>
      <div class="grid grid-cols-2 gap-3 flex-1 min-w-0">
        <div class="min-w-0">
          <div class="text-xs sm:text-sm text-muted">
            {{ t('tournamentInfosTab.dates.start') }}
          </div>
          <div class="font-semibold text-white text-sm sm:text-base truncate">
            {{ formatDay(store.tournament!.startDate) }}
          </div>
        </div>
        <div class="min-w-0">
          <div class="text-xs sm:text-sm text-muted">
            {{ t('tournamentInfosTab.dates.end') }}
          </div>
          <div class="font-semibold text-white text-sm sm:text-base truncate">
            {{ formatDay(store.tournament!.endDate) }}
          </div>
        </div>
      </div>
    </div>

    <div
      class="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4"
      :class="store.tournament!.teamMode === 'static' ? 'sm:grid-cols-3' : 'sm:grid-cols-2'"
    >
      <!-- Participants -->
      <button
        @click="navigateTo('participants')"
        class="group flex items-center justify-between p-4 sm:p-5 bg-surface-container-low rounded-xl border border-outline-variant hover:border-primary-500 active:scale-[0.98] transition text-left cursor-pointer"
      >
        <div class="flex items-center gap-3">
          <div
            class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-mode-championship-container flex items-center justify-center shrink-0"
          >
            <i class="fa fa-users text-mode-championship text-sm sm:text-base" />
          </div>
          <div>
            <div class="font-semibold text-white text-sm sm:text-base">
              {{ t('tournamentInfosTab.participants.title') }}
            </div>
            <div class="text-xs sm:text-sm text-muted">
              {{ t('tournamentInfosTab.participants.subtitle') }}
            </div>
          </div>
        </div>
        <div class="flex items-center gap-2 shrink-0">
          <UBadge :label="store.participantCount" color="neutral" variant="soft" size="md" />
          <i
            class="fa fa-chevron-right text-muted text-xs sm:text-sm group-hover:text-primary transition-colors"
          />
        </div>
      </button>

      <!-- Format -->
      <button
        @click="navigateTo('settings')"
        class="group flex items-center justify-between p-4 sm:p-5 bg-surface-container-low rounded-xl border border-outline-variant hover:border-primary-500 active:scale-[0.98] transition text-left cursor-pointer"
        data-testid="settings-card"
      >
        <div class="flex items-center gap-3">
          <div
            class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-mode-ranked-container flex items-center justify-center shrink-0"
          >
            <i class="fa fa-sliders text-primary text-sm sm:text-base" />
          </div>
          <div>
            <div class="font-semibold text-white text-sm sm:text-base">
              {{ t('tournamentInfosTab.settings.title') }}
            </div>
            <div class="text-xs sm:text-sm text-muted">
              {{ t('tournamentInfosTab.settings.subtitle') }}
            </div>
          </div>
        </div>
        <i
          class="fa fa-chevron-right text-muted text-xs sm:text-sm group-hover:text-primary transition-colors shrink-0"
        />
      </button>

      <!-- Équipes (static uniquement) -->
      <button
        v-if="store.tournament!.teamMode === 'static'"
        @click="navigateTo('teams')"
        class="group flex items-center justify-between p-4 sm:p-5 bg-surface-container-low rounded-xl border border-outline-variant hover:border-primary-500 active:scale-[0.98] transition text-left cursor-pointer"
      >
        <div class="flex items-center gap-3">
          <div
            class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-success-container flex items-center justify-center shrink-0"
          >
            <i class="fa fa-shield-halved text-match-win text-sm sm:text-base" />
          </div>
          <div>
            <div class="font-semibold text-white text-sm sm:text-base">
              {{ t('tournamentInfosTab.teams.title') }}
            </div>
            <div class="text-xs sm:text-sm text-muted">
              {{ t('tournamentInfosTab.teams.subtitle') }}
            </div>
          </div>
        </div>
        <i
          class="fa fa-chevron-right text-muted text-xs sm:text-sm group-hover:text-primary transition-colors shrink-0"
        />
      </button>

      <!-- Badges -->
      <button
        v-if="store.tournament!.mode === 'ranked'"
        @click="navigateTo('badges')"
        class="group flex items-center justify-between p-4 sm:p-5 bg-surface-container-low rounded-xl border border-outline-variant hover:border-primary-500 active:scale-[0.98] transition text-left cursor-pointer"
      >
        <div class="flex items-center gap-3">
          <div
            class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-mode-ranked-container flex items-center justify-center shrink-0"
          >
            <i class="fa fa-medal text-primary text-sm sm:text-base" />
          </div>
          <div>
            <div class="font-semibold text-white text-sm sm:text-base">
              {{ t('tournamentInfosTab.badges.title') }}
            </div>
            <div class="text-xs sm:text-sm text-muted">
              {{ t('tournamentInfosTab.badges.subtitle') }}
            </div>
          </div>
        </div>
        <i
          class="fa fa-chevron-right text-muted text-xs sm:text-sm group-hover:text-primary transition-colors shrink-0"
        />
      </button>

      <!-- Rulebook: the written text, not the settings -->
      <button
        v-if="store.tournament!.rulesId"
        @click="router.push(`/rules/${store.tournament!.rulesId}`)"
        class="group flex items-center justify-between p-4 sm:p-5 bg-surface-container-low rounded-xl border border-outline-variant hover:border-primary-500 active:scale-[0.98] transition text-left cursor-pointer"
      >
        <div class="flex items-center gap-3">
          <div
            class="w-9 h-9 sm:w-10 sm:h-10 rounded-lg bg-gold-container flex items-center justify-center shrink-0"
          >
            <i class="fa fa-scroll text-gold text-sm sm:text-base" />
          </div>
          <div>
            <div class="font-semibold text-white text-sm sm:text-base">
              {{ t('tournamentInfosTab.rules.title') }}
            </div>
            <div class="text-xs sm:text-sm text-muted">
              {{ t('tournamentInfosTab.rules.subtitle') }}
            </div>
          </div>
        </div>
        <i
          class="fa fa-chevron-right text-muted text-xs sm:text-sm group-hover:text-primary transition-colors shrink-0"
        />
      </button>
    </div>

    <div
      v-if="store.tournament!.description"
      class="bg-surface-container-low rounded-xl border border-outline-variant p-4 sm:p-6 tournament-description text-default"
      v-html="safeDescription"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import { sanitizeHtml } from '@/utils/sanitize-html'

const store = useTournamentDetailStore()
const safeDescription = computed(() => sanitizeHtml(store.tournament?.description))
const router = useRouter()
const route = useRoute()
const { t, locale } = useI18n()

/** Tournament dates are whole days: no time, and the month spelled out to be unambiguous. */
function formatDay(date: Date | string): string {
  const day = date instanceof Date ? date : new Date(date)
  return day.toLocaleDateString(locale.value, { day: 'numeric', month: 'long', year: 'numeric' })
}

function navigateTo(tab: string) {
  router.push({ name: 'tournament-tab', params: { id: route.params.id, tab } })
}
</script>

<style scoped>
:deep(.tournament-description h2) {
  font-size: 1.5rem;
  font-weight: 700;
  margin-top: 1.5rem;
  margin-bottom: 0.75rem;
}
:deep(.tournament-description h3) {
  font-size: 1.25rem;
  font-weight: 600;
  margin-top: 1rem;
  margin-bottom: 0.5rem;
}
:deep(.tournament-description ul) {
  list-style-type: disc;
  padding-left: 1.5rem;
  margin: 0.5rem 0;
}
:deep(.tournament-description ol) {
  list-style-type: decimal;
  padding-left: 1.5rem;
  margin: 0.5rem 0;
}
:deep(.tournament-description p) {
  margin: 0.5rem 0;
}
:deep(.tournament-description strong) {
  font-weight: 700;
}
:deep(.tournament-description em) {
  font-style: italic;
}
:deep(.tournament-description u) {
  text-decoration: underline;
}
:deep(.tournament-description a) {
  color: var(--ui-primary);
  text-decoration: underline;
}
</style>
