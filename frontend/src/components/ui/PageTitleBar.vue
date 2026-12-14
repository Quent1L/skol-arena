<template>
  <!-- The title bar of a secondary screen (tournament badges, teams, rules): one look
       everywhere, so a sub-page reads the same whichever way it was reached. -->
  <div class="bg-surface border-b border-outline-variant">
    <div class="h-14 flex items-center gap-2 px-4" :class="innerClass">
      <slot name="leading" />
      <h1 class="font-headline text-base font-bold text-highlighted truncate">
        {{ title }}
      </h1>
    </div>
  </div>
</template>

<script setup lang="ts">
defineProps<{
  title: string
  /** Width constraint of the content, for a page whose body is centred. */
  innerClass?: string
}>()
</script>
