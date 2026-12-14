<template>
  <div :class="store.challengesEnabled ? 'flex gap-6' : ''">
    <SubTabSidebar
      v-if="store.challengesEnabled"
      :options="subTabs"
      :model-value="sub"
      @update:model-value="setSub"
    />
    <div class="min-w-0 flex-1">
      <ChallengeList
        v-if="showChallenges"
        :tournament-id="store.tournamentId"
        :can-create="store.canChallenge"
        :can-manage="store.canManageTournament"
        :summary="store.challengeSummary"
      />
      <MatchList
        v-else
        :tournament-id="store.tournamentId"
        :bracket-mode="store.tournament!.mode === 'bracket'"
        :players="
          store.participants.map((p) => ({ id: p.userId, displayName: p.user.displayName }))
        "
        :current-player-id="store.appUser?.id"
        :allow-draw="store.tournament!.allowDraw"
        :show-disputed-filter="store.canManageTournament"
        :refresh-key="store.matchesRefreshKey"
        scroll-mode="window"
      />
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import { useSubTabs } from '@/composables/ui/useSubTabs'
import MatchList from '@/components/MatchList.vue'
import SubTabSidebar from '@/components/ui/SubTabSidebar.vue'
import ChallengeList from '@/components/challenge/ChallengeList.vue'

const store = useTournamentDetailStore()
const { t } = useI18n()

// Same values and query param as the mobile switcher.
const subTabs = computed(() => [
  { value: 'matches' as const, label: t('matchesSubTabs.matches') },
  {
    value: 'challenges' as const,
    label: t('matchesSubTabs.challenges'),
    badge: store.challengeSummary?.toAnswerCount,
  },
])
const { active: sub, setActive: setSub } = useSubTabs({ options: subTabs, queryKey: 'matchesSub' })
const showChallenges = computed(() => store.challengesEnabled && sub.value === 'challenges')
</script>
