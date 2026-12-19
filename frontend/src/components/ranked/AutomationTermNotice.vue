<template>
  <UAlert
    v-if="term.elapsed"
    color="warning"
    variant="subtle"
    icon="i-fa7-solid:triangle-exclamation"
    :title="t('automationTermNotice.elapsedTitle')"
    :description="elapsedDescription"
  />
  <UAlert
    v-else
    color="neutral"
    variant="subtle"
    icon="i-fa7-solid:calendar-check"
    :description="description"
  />
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import type { SeasonAutomationMode } from '@skol-arena/shared/types/index'
import type { AutomationTermPreview } from '@/composables/ranked/automation-term'

const props = defineProps<{
  term: AutomationTermPreview
  mode: SeasonAutomationMode
  /** A draft's chain is counted from the day it is started, not from a known date. */
  isDraft: boolean
}>()

const { t, locale } = useI18n()

const lastDayLabel = computed(() =>
  props.term.lastDay.toLocaleDateString(locale.value, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }),
)

const rolloverTime = computed(() =>
  props.term.rolloverAt.toLocaleTimeString(locale.value, { hour: '2-digit', minute: '2-digit' }),
)

const elapsedDescription = computed(() => {
  const params = { lastDay: lastDayLabel.value }
  if (props.mode === 'chain') return t('automationTermNotice.elapsedChain', params)
  return props.isDraft
    ? t('automationTermNotice.elapsedCloseDraft', params)
    : t('automationTermNotice.elapsedClose', params)
})

const description = computed(() => {
  const params = { lastDay: lastDayLabel.value, time: rolloverTime.value }
  if (props.mode === 'close') return t('automationTermNotice.close', params)
  return props.isDraft
    ? t('automationTermNotice.chainDraft', params)
    : t('automationTermNotice.chain', params)
})
</script>
