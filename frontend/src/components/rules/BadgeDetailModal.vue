<template>
  <UModal :title="badge.label">
    <slot />

    <template #body>
      <div class="flex items-start gap-3">
        <i :class="badge.icon || 'fa fa-medal'" class="text-2xl text-primary shrink-0 mt-0.5" />
        <p class="text-sm text-default whitespace-pre-line">
          {{ badge.description }}
        </p>
      </div>

      <div class="mt-5 text-xs font-bold text-muted uppercase tracking-wide">
        {{ t('badgeDetail.holders', holders.length) }}
      </div>
      <p v-if="!holders.length" class="mt-2 text-sm text-muted">
        {{ t('badgeDetail.noHolder') }}
      </p>
      <ul v-else class="mt-1 divide-y divide-outline-variant">
        <li v-for="holder in holders" :key="holder.id" class="flex items-center gap-3 py-2">
          <PlayerAvatar
            :name="holder.displayName"
            :color-key="holder.shortName"
            :player-id="holder.id"
            size="sm"
          />
          <RouterLink
            :to="playerLink(holder.id, tournamentId)"
            class="min-w-0 flex-1 truncate text-sm font-medium text-primary hover:text-primary"
            >{{ holder.displayName }}</RouterLink
          >
          <UBadge v-if="holder.earnedHere" color="primary" variant="subtle" size="sm">
            {{ t('badgeDetail.thisSeason') }}
          </UBadge>
          <span class="w-8 text-right text-sm font-semibold tabular-nums text-muted">
            {{ t('badgeDetail.times', { count: holder.count }) }}
          </span>
        </li>
      </ul>
    </template>
  </UModal>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import PlayerAvatar from '@/components/PlayerAvatar.vue'
import { playerLink } from '@/utils/player-link'
import type { AvailableBadge } from '@skol-arena/shared/types/index'

/**
 * The badge's full card: the tile only has room for a name, so the description and
 * the holders live here. The default slot is the trigger — the tile itself.
 */
const props = defineProps<{
  badge: AvailableBadge
  tournamentId: string
}>()

const { t } = useI18n()

/** Already sorted by the server: this season's holders first, then by award count. */
const holders = computed(() => props.badge.holders ?? [])
</script>
