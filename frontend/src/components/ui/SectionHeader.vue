<template>
  <div class="flex items-center gap-2.5">
    <i :class="icon" class="shrink-0 text-base text-muted" aria-hidden="true" />
    <h2 class="font-headline min-w-0 truncate text-lg font-bold text-highlighted sm:text-xl">
      {{ title }}
    </h2>
    <span
      v-if="count != null"
      class="shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums"
      :class="countClass ?? 'bg-surface-container-high text-muted'"
    >
      {{ count }}
    </span>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  icon: string
  title: string
  count?: number
  /** Tint of the count pill, when the count is a call to act. */
  countClass?: string
}>()
</script>
