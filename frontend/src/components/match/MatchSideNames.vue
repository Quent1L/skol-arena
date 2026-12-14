<template>
  <span v-if="!mvpNames" class="truncate">{{ label }}</span>
  <!-- Names hidden (named team) or too many to sit side by side: the MVP is spelled out after them. -->
  <span v-else-if="side.teamName || side.players.length > 3" class="flex items-center gap-1">
    <span class="min-w-0 truncate">{{ label }}</span>
    <span class="flex max-w-2/3 shrink-0 items-center gap-1">
      <span aria-hidden="true">·</span>
      <MvpBadge icon-only />
      <span class="min-w-0 truncate">{{ mvpNames }}</span>
    </span>
  </span>
  <!-- Each name truncates on its own, so the medal never disappears with a long line. -->
  <span v-else class="flex items-center gap-1">
    <template v-for="(player, index) in side.players" :key="player.id">
      <span v-if="index > 0" class="shrink-0">/</span>
      <span class="min-w-0 truncate">{{ player.displayName }}</span>
      <MvpBadge v-if="player.isMvp" icon-only />
    </template>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import type { ClientMatchCard } from '@skol-arena/shared/types/index'
import MvpBadge from '@/components/votes/MvpBadge.vue'

/** The names of one side on a match card, with the medal on the MVP rather than on the side. */
const props = defineProps<{ side: ClientMatchCard['sides'][number] }>()

const joinNames = (players: { displayName: string }[]) =>
  players.map((p) => p.displayName).join(' / ')

const label = computed(() => props.side.teamName ?? joinNames(props.side.players))
const mvpNames = computed(() => joinNames(props.side.players.filter((p) => p.isMvp)))
</script>
