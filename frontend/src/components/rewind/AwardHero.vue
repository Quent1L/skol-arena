<template>
  <!-- Laid out in a row rather than a stack: six centred lines for a single
       award pushed the rest of the card below the fold on a phone. -->
  <div
    class="relative flex items-center gap-3 overflow-hidden rounded-3xl px-4 py-3"
    :class="
      isMine
        ? 'bg-mode-ranked-container ring-1 ring-mode-ranked/60 ring-inset'
        : 'bg-surface-container-low ring-1 ring-outline-variant ring-inset'
    "
  >
    <i :class="icon" class="relative shrink-0 text-3xl" :style="{ color: accent }" />

    <div class="relative min-w-0 flex-1">
      <div class="flex items-center gap-2">
        <span class="truncate text-xs font-semibold uppercase tracking-widest text-default">
          {{ label }}
        </span>
        <span
          v-if="isMine"
          class="shrink-0 rounded-full bg-gold-container px-2 py-0.5 text-xs font-bold text-gold"
        >
          {{ t('rewind.awards.yours') }}
        </span>
      </div>
      <div class="truncate text-lg font-bold leading-tight">{{ playerName }}</div>
      <div v-if="detail" class="truncate text-xs text-muted">{{ detail }}</div>
    </div>

    <!-- The unit sits under the figure instead of extending it: "+342 MMR" on a
         single line ate the width the player's name needed. -->
    <div class="relative shrink-0 text-right">
      <div class="text-3xl font-extrabold leading-none tabular-nums" :style="{ color: accent }">
        {{ prefix }}{{ counted }}
      </div>
      <div v-if="unit" class="text-xs uppercase tracking-widest text-muted">{{ unit }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, toRef } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCountUp } from '@/composables/ui/useCountUp'

const props = withDefaults(
  defineProps<{
    label: string
    playerName: string
    value: number
    icon: string
    accent: string
    detail?: string
    prefix?: string
    suffix?: string
    isMine?: boolean
  }>(),
  { prefix: '', suffix: '', isMine: false },
)

const { t } = useI18n()
const { value: counted } = useCountUp(toRef(props, 'value'))

// Callers pass the suffix as it would read inline (" MMR", " %"); on its own
// line the leading space has to go.
const unit = computed(() => props.suffix.trim())
</script>
