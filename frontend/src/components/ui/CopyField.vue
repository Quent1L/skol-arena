<template>
  <UFormField :label="label">
    <div class="flex gap-2">
      <UInput :model-value="value" readonly class="min-w-0 flex-1" :ui="{ base: 'font-mono' }" />
      <UButton
        :icon="copied ? 'i-fa7-solid:check' : 'i-fa7-solid:copy'"
        color="neutral"
        variant="outline"
        :aria-label="t('common.copy')"
        @click="copy()"
      />
    </div>
  </UFormField>
</template>

<script setup lang="ts">
import { useClipboard } from '@vueuse/core'
import { useI18n } from 'vue-i18n'

const props = defineProps<{ label: string; value: string }>()
const { t } = useI18n()
// `legacy`: the clipboard API is missing on an instance served over plain HTTP.
const { copy, copied } = useClipboard({ source: () => props.value, legacy: true })
</script>
