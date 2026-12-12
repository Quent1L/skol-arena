<template>
  <div
    v-for="({ round, matches }, i) in rounds"
    :key="round.id"
    class="absolute top-0 left-0 h-full w-(--bracket-col-w)"
    :class="{ 'bracket-column--animated': animated }"
    :style="{ transform: columns[i]!.transform }"
    :aria-hidden="columns[i]!.hidden"
    :inert="columns[i]!.hidden"
    data-test="bracket-column"
  >
    <div
      class="sticky top-(--bracket-sticky-top,0px) z-10 flex h-(--bracket-header-h) items-center justify-center bg-background px-2"
    >
      <h3 class="truncate font-headline text-sm font-bold text-highlighted">
        {{ roundName(round) }}
      </h3>
    </div>

    <div class="absolute inset-x-0 top-(--bracket-header-h)">
      <div
        v-for="(line, k) in columns[i]!.lines"
        :key="`line-${k}`"
        data-flip
        class="absolute h-px border-t border-(--ui-border-accented)"
        :style="px(line)"
      />
      <div
        v-for="(hook, k) in columns[i]!.hooks"
        :key="`hook-${k}`"
        data-flip
        class="absolute origin-top rounded-r-[4px] border border-l-0 border-(--ui-border-accented)"
        :style="px(hook)"
      />
      <div
        v-for="(entry, k) in matches"
        :key="entry.match.id"
        data-flip
        class="absolute inset-x-0 h-(--bracket-match-h) px-3 py-2"
        :style="{ top: `${columns[i]!.tops[k]}px` }"
      >
        <BracketMatchCard
          :match="entry.match"
          :round-name="roundName(round)"
          :bracket-type="bracketType"
          :is-final="round.id === finalRoundId"
          :seeds="seeds"
          @click="emit('goToMatch', $event)"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { ClientBracketSeed } from '@skol-arena/shared'
import BracketMatchCard from '@/components/bracket/BracketMatchCard.vue'
import type { BracketColumn, BracketRoundWithMatches } from '@/composables/bracket/useBracketLayout'
import { useServerLabels } from '@/i18n/serverLabels'

/** The rounds, cards and connectors of a bracket, placed by `useBracketLayout`. */
defineProps<{
  rounds: BracketRoundWithMatches[]
  columns: BracketColumn[]
  seeds: ClientBracketSeed[]
  bracketType: 'winners' | 'losers' | 'bronze'
  finalRoundId?: string
  /** Slide the columns to their new place rather than jump. */
  animated?: boolean
}>()
const emit = defineEmits<{ goToMatch: [matchId: string] }>()

const { roundName } = useServerLabels()

function px(box: object): Record<string, string> {
  return Object.fromEntries(Object.entries(box).map(([key, value]) => [key, `${value}px`]))
}
</script>

<style scoped>
.bracket-column--animated {
  transition: transform 450ms cubic-bezier(0.2, 0, 0, 1);
}
</style>
