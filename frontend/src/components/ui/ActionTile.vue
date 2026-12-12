<template>
  <!-- A blocked action stays visible as a real disabled button: the description then
       says why, which is the answer the player is looking for. -->
  <component
    :is="isLink ? RouterLink : 'button'"
    v-bind="isLink ? { to } : { type: 'button', disabled }"
    class="flex w-full min-w-0 items-center gap-3 rounded-xl border border-outline-variant bg-surface-container-low p-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-primary"
    :class="disabled ? 'cursor-not-allowed opacity-60' : 'hover:bg-surface-container'"
  >
    <span class="flex size-10 shrink-0 items-center justify-center rounded-lg" :class="iconClass">
      <i :class="icon" aria-hidden="true" />
    </span>
    <span class="flex min-w-0 flex-1 flex-col">
      <span class="truncate text-sm font-semibold text-highlighted">{{ title }}</span>
      <span class="text-xs text-muted" :data-test="descriptionTest">{{ description }}</span>
    </span>
    <i v-if="isLink" class="fa fa-chevron-right shrink-0 text-xs text-muted" aria-hidden="true" />
  </component>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import { RouterLink, type RouteLocationRaw } from 'vue-router'

/** A primary action spelled out: icon, what it does, and one line on what it is for. */
const props = defineProps<{
  icon: string
  title: string
  description: string
  to?: RouteLocationRaw
  disabled?: boolean
  /** Tailwind classes of the icon's square: its tint tells the actions apart. */
  iconClass: string
  /** Test id of the description, so a test can read why an action is blocked. */
  descriptionTest?: string
}>()

const isLink = computed(() => !!props.to && !props.disabled)
</script>
