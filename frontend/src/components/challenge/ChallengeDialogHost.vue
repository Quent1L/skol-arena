<template>
  <CreateChallengeModal
    v-if="target && target.tournamentId === tournamentId && currentUserId"
    :open="!!target"
    :tournament-id="tournamentId"
    :opponent-id="target.id"
    :opponent-name="target.displayName"
    :allow-doubles="allowDoubles"
    :current-user-id="currentUserId"
    @update:open="(v: boolean) => !v && closeChallenge()"
  />
</template>

<script setup lang="ts">
import { onUnmounted } from 'vue'
import { useChallengeDialog } from '@/composables/challenge/useChallengeDialog'
import CreateChallengeModal from './CreateChallengeModal.vue'

defineProps<{ tournamentId: string; currentUserId?: string; allowDoubles: boolean }>()

const { target, closeChallenge } = useChallengeDialog()
onUnmounted(closeChallenge)
</script>
