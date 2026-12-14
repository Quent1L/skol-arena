<template>
  <div v-if="lines.length > 0" class="flex flex-col gap-0.5" data-test="challenge-delta-lines">
    <div v-for="line in lines" :key="line.key" class="text-xs font-semibold" :class="line.class">
      <i class="fa-solid" :class="line.icon"></i> {{ line.label }} {{ line.value > 0 ? '+' : ''
      }}{{ line.value }}
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'

/** The part of a match's MMR change that came from a challenge it decided (spec §9.5). */
const props = defineProps<{ challengeDelta?: number; shieldDelta?: number }>()

const { t } = useI18n()

const tone = (value: number) => (value >= 0 ? 'text-match-win' : 'text-match-loss')

const lines = computed(() => {
  const out = []
  const stake = props.challengeDelta ?? 0
  const shield = props.shieldDelta ?? 0
  if (stake !== 0) {
    const label = stake > 0 ? t('challengeDeltaLines.won') : t('challengeDeltaLines.lost')
    out.push({ key: 'stake', icon: 'fa-khanda', label, value: stake, class: tone(stake) })
  }
  if (shield !== 0) {
    const label = t('challengeDeltaLines.shield')
    out.push({ key: 'shield', icon: 'fa-shield-halved', label, value: shield, class: tone(shield) })
  }
  return out
})
</script>
