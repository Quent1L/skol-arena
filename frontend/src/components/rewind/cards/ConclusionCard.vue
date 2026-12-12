<template>
  <RewindCardShell
    :eyebrow="t('rewind.conclusion.eyebrow')"
    :title="t('rewind.conclusion.title')"
    :subtitle="t('rewind.conclusion.subtitle')"
  >
    <div class="flex flex-col items-center gap-3">
      <div class="relative flex h-16 w-16 items-center justify-center">
        <i class="fa fa-hand-peace relative text-4xl text-primary" />
      </div>

      <div
        v-if="nextSeason"
        class="flex w-full flex-col items-center gap-2 rounded-2xl bg-surface-container-low ring-1 ring-outline-variant ring-inset px-4 py-4"
      >
        <span class="text-xs uppercase tracking-wide text-muted">
          {{ t('rewind.conclusion.nextSeason') }}
        </span>
        <span class="text-lg font-bold">{{ nextSeason.name }}</span>
        <span class="text-sm text-muted">
          {{ t('rewind.conclusion.startsOn', { date: startDate }) }}
        </span>
        <!-- z-30 keeps this above the deck's mobile tap zones (z-20). -->
        <button
          class="relative z-30 w-full rounded-xl bg-primary-container py-3 text-sm font-semibold transition-colors hover:bg-mode-ranked"
          @click="$emit('join', nextSeason.id)"
        >
          {{ t('rewind.conclusion.join') }}
        </button>
      </div>

      <p v-else class="text-center text-sm text-muted">
        {{ t('rewind.conclusion.noNextSeason') }}
      </p>
    </div>
  </RewindCardShell>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { PlayerRewindPayload } from '@skol-arena/shared/types/index'
import { formatRewindDate } from '@/composables/ranked/rewind.service'
import RewindCardShell from '../RewindCardShell.vue'

const props = defineProps<{ player: PlayerRewindPayload | null }>()
defineEmits<{ (e: 'join', seasonId: string): void }>()

const { t, locale } = useI18n()

const nextSeason = computed(() => props.player?.conclusion.nextSeason ?? null)
const startDate = computed(() =>
  nextSeason.value ? formatRewindDate(nextSeason.value.startDate, locale.value) : '',
)
</script>
