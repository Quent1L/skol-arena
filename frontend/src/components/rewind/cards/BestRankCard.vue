<template>
  <RewindCardShell
    :eyebrow="t('rewind.bestRank.eyebrow')"
    :title="t('rewind.bestRank.title')"
    :subtitle="t('rewind.bestRank.subtitle')"
  >
    <div class="flex flex-col gap-2.5">
      <div
        class="flex flex-col items-center gap-0.5 rounded-3xl bg-surface-container-low ring-1 ring-outline-variant ring-inset px-5 py-4"
      >
        <i class="fa fa-ranking-star text-3xl text-mode-championship" />
        <span class="text-4xl font-extrabold tabular-nums text-mode-championship">#{{ best }}</span>
        <span class="text-xs uppercase tracking-wide text-muted">
          {{ t('rewind.bestRank.peakPosition') }}
        </span>
      </div>

      <div class="grid grid-cols-3 gap-2">
        <RewindStat
          :value="player.bestRank.matchesInTop1"
          :label="t('rewind.bestRank.top1')"
          value-class="text-gold"
        />
        <RewindStat
          :value="player.bestRank.matchesInTop3"
          :label="t('rewind.bestRank.top3')"
          value-class="text-primary"
        />
        <RewindStat
          :value="player.bestRank.matchesInTop5"
          :label="t('rewind.bestRank.top5')"
          value-class="text-mode-championship"
        />
      </div>

      <p class="text-center text-xs text-muted">{{ t('rewind.bestRank.measuredInMatches') }}</p>
    </div>
  </RewindCardShell>
</template>

<script setup lang="ts">
import { toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerRewindPayload } from '@skol-arena/shared/types/index'
import { useCountUp } from '@/composables/ui/useCountUp'
import RewindCardShell from '../RewindCardShell.vue'
import RewindStat from '../RewindStat.vue'

const props = defineProps<{ player: PlayerRewindPayload }>()

const { t } = useI18n()
const { value: best } = useCountUp(toRef(props.player.bestRank, 'bestRank'), {
  from: props.player.finalRank.totalPlayers,
})
</script>
