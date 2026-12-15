<template>
  <component :is="resolvedTab" v-if="resolvedTab" />
  <div v-else class="text-center py-12 text-muted">
    <i class="fa fa-exclamation-circle text-4xl mb-4 block"></i>
    <p>{{ t('tournamentTabView.tabNotFound') }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue'
import { useRoute } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { isTournamentTab, type TournamentTab } from './tab-names'

const route = useRoute()
const { t } = useI18n()

const tabComponents: Record<TournamentTab, ReturnType<typeof defineAsyncComponent>> = {
  infos: defineAsyncComponent(() => import('./TournamentInfosTab.vue')),
  participants: defineAsyncComponent(() => import('./TournamentParticipantsTab.vue')),
  settings: defineAsyncComponent(() => import('./TournamentSettingsTab.vue')),
  teams: defineAsyncComponent(() => import('./TournamentTeamsTab.vue')),
  stats: defineAsyncComponent(() => import('./TournamentStatsCombinedTab.vue')),
  standings: defineAsyncComponent(() => import('./TournamentStandingsTab.vue')),
  bracket: defineAsyncComponent(() => import('./TournamentBracketTab.vue')),
  rounds: defineAsyncComponent(() => import('./TournamentRoundsTab.vue')),
  matches: defineAsyncComponent(() => import('./TournamentMatchesTab.vue')),
  badges: defineAsyncComponent(() => import('./TournamentBadgesTab.vue')),
}

const resolvedTab = computed(() => {
  const tab = route.params.tab
  return isTournamentTab(tab) ? tabComponents[tab] : null
})
</script>
