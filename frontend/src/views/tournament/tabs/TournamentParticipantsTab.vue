<template>
  <div class="space-y-4">
    <div class="flex items-center gap-2 text-base font-semibold text-white">
      {{ t('tournamentParticipantsTab.title') }}
      <UBadge :label="store.participantCount" color="neutral" variant="soft" size="md" />
    </div>
    <TournamentParticipantsList
      :participants="store.participants"
      :loading="store.loadingParticipants"
      :tournament-id="store.tournamentId"
      :can-manage="store.canManageTournament"
      @participant-added="store.reloadParticipants()"
    />
  </div>
</template>

<script setup lang="ts">
import { useI18n } from 'vue-i18n'
import { useTournamentDetailStore } from '@/stores/tournamentDetail.store'
import TournamentParticipantsList from '@/components/tournament/TournamentParticipantsList.vue'

const store = useTournamentDetailStore()
const { t } = useI18n()
</script>
