<template>
  <nav role="tablist" :aria-label="label" class="w-48 shrink-0 flex flex-col gap-1">
    <button
      v-for="option in options"
      :key="option.value"
      role="tab"
      :aria-selected="modelValue === option.value"
      class="flex w-full items-center justify-between gap-2 text-left px-4 py-2.5 rounded-full text-sm font-semibold transition-colors"
      :class="
        modelValue === option.value
          ? 'bg-mode-ranked-container text-on-mode-ranked-container'
          : 'text-muted hover:bg-surface-container'
      "
      :data-test="`subtab-${option.value}`"
      @click="emit('update:modelValue', option.value)"
    >
      {{ option.label }}
      <UBadge v-if="option.badge" color="error" size="sm" :label="String(option.badge)" />
    </button>
  </nav>
</template>

<script setup lang="ts" generic="V extends string">
import type { SubTabOption } from '@/composables/ui/useSubTabs'

defineProps<{
  options: readonly SubTabOption<V>[]
  modelValue: V
  label?: string
}>()

const emit = defineEmits<{ 'update:modelValue': [V] }>()
</script>
