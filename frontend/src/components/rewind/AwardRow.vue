<template>
  <div
    class="flex items-center gap-3 rounded-2xl px-4 py-2.5"
    :class="
      isMine
        ? 'bg-mode-ranked-container ring-1 ring-mode-ranked/60 ring-inset'
        : 'bg-surface-container-low ring-1 ring-outline-variant ring-inset'
    "
  >
    <i :class="icon" class="w-5 text-center text-base" :style="{ color: accent }" />
    <div class="min-w-0 flex-1">
      <div class="truncate text-xs uppercase tracking-wide text-default">{{ label }}</div>
      <div class="truncate text-sm font-semibold">{{ playerName }}</div>
    </div>
    <div class="shrink-0 text-right">
      <div class="text-base font-extrabold tabular-nums" :style="{ color: accent }">
        {{ prefix }}{{ value }}{{ suffix }}
      </div>
      <div v-if="detail" class="text-xs text-muted">{{ detail }}</div>
    </div>
  </div>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{
    label: string
    playerName: string
    value: number | string
    icon: string
    accent: string
    detail?: string
    prefix?: string
    suffix?: string
    isMine?: boolean
  }>(),
  { prefix: '', suffix: '', isMine: false },
)
</script>
