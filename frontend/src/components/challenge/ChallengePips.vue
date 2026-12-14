<template>
  <!-- One dot per win needed to take the series. The caller names it for screen readers. -->
  <span class="flex shrink-0 items-center gap-1" role="img">
    <span
      v-for="i in total"
      :key="i"
      class="rounded-full"
      :class="[
        large ? 'size-3.5 sm:size-5' : 'size-2.5',
        i <= wins ? wonClass : 'bg-surface-container-highest',
      ]"
      :data-won="i <= wins"
    />
  </span>
</template>

<script setup lang="ts">
withDefaults(defineProps<{ wins: number; total: number; wonClass?: string; large?: boolean }>(), {
  wonClass: 'bg-match-win',
})
</script>
